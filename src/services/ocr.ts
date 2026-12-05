import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { APP_CONFIG } from '../constants/config';
import { OcrExtractionResult, UnidentifiedParcel } from '../types';
import {
  matchResidentsAgainstExtracted,
  ParsedLabelFields,
  parseParcelLabelText,
} from '../utils/ocrParser';
import { apiClient, normalizeApiError } from './api';
import { getMockCurrentUser } from './auth';
import { addMockUnidentified, upsertMockParcel } from './parcel';
import { getMockResidentsDirectory } from './resident';

let lastOcrResultsById: Record<string, OcrExtractionResult> = {};

export function getCachedOcrResult(parcelId: string): OcrExtractionResult | null {
  return lastOcrResultsById[parcelId] ?? null;
}

export function cacheOcrResult(result: OcrExtractionResult): void {
  lastOcrResultsById[result.parcelId] = result;
}

export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

function getLocalOcrEndpoint(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      return `http://${host}:8000/ocr`;
    }
  }
  return `${APP_CONFIG.apiBaseUrl}/ocr`;
}

async function uriToBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.readAsDataURL(blob);
  });
}

async function runLocalTesseractOcr(
  imageUri: string,
  onProgress?: (percent: number) => void,
  providedBase64?: string
): Promise<ParsedLabelFields> {
  onProgress?.(20);
  const endpoint =
    Platform.OS === 'web' ? 'http://localhost:8000/ocr' : getLocalOcrEndpoint();

  try {
    const imageBase64 = providedBase64 || (await uriToBase64(imageUri));
    onProgress?.(45);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        fields?: ParsedLabelFields;
        text?: string;
      };
      onProgress?.(100);
      if (json.fields) {
        return json.fields;
      }
      return parseParcelLabelText(json.text || '');
    }
  } catch (err) {
    if (Platform.OS !== 'web') {
      throw {
        status: 0,
        code: 'NETWORK_ERROR',
        message:
          err instanceof Error
            ? `Could not reach local OCR server (${err.message}).`
            : 'Could not reach local OCR server.',
      };
    }
  }

  // Web-only in-browser fallback if local OCR server is not running
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', undefined, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.min(95, Math.round(50 + m.progress * 45)));
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(imageUri);
    onProgress?.(100);
    return parseParcelLabelText(text || '');
  } finally {
    await worker.terminate();
  }
}

export const ocrService = {
  /**
   * Upload the original parcel photograph to the backend OCR service (or run local Tesseract OCR on web),
   * extract recipient fields, and match against registered residents in the guard's property.
   */
  async uploadAndProcessParcelImage(
    imageUri: string,
    onProgress?: (percent: number) => void,
    existingParcelId?: string,
    providedBase64?: string
  ): Promise<OcrExtractionResult> {
    if (APP_CONFIG.useMockApi) {
      const currentGuard = getMockCurrentUser();
      const parcelId = existingParcelId || `sp-${Date.now().toString().slice(-4)}`;
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const extracted = await runLocalTesseractOcr(
        imageUri,
        onProgress,
        providedBase64
      );
      const directory = getMockResidentsDirectory(currentGuard?.propertyId);
      const { matchType, matchedResidents, confidence } =
        matchResidentsAgainstExtracted(extracted, directory);

      upsertMockParcel({
        id: parcelId,
        parcelCode: parcelId.toUpperCase(),
        status: 'PENDING_IDENTIFICATION',
        guardId: currentGuard?.id,
        propertyId: currentGuard?.propertyId,
        imageUrl: imageUri,
        ocrRecipientName: extracted.extractedName,
        ocrPhone: extracted.extractedPhone,
        ocrAddress: extracted.extractedAddress,
        courierCompany: extracted.courierCompany || null,
        trackingNumber: extracted.trackingNumber || null,
        ocrConfidence: confidence,
        receivedDate: dateStr,
        receivedTime: timeStr,
      });

      const result: OcrExtractionResult = {
        parcelId,
        imageUrl: imageUri,
        extractedName: extracted.extractedName,
        extractedPhone: extracted.extractedPhone,
        extractedAddress: extracted.extractedAddress,
        extractedFlatNumber: extracted.extractedFlatNumber,
        courierCompany: extracted.courierCompany,
        trackingNumber: extracted.trackingNumber,
        confidence,
        matchType,
        matchedResidents,
        receivedDate: dateStr,
        receivedTime: timeStr,
      };
      cacheOcrResult(result);
      return result;
    }

    try {
      const formData = new FormData();
      const filename = imageUri.split('/').pop() || `parcel_${Date.now()}.jpg`;
      const ext = filename.split('.').pop()?.toLowerCase();
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

      formData.append('image', {
        uri: imageUri,
        name: filename,
        type: mimeType,
      } as unknown as Blob);

      const response = await apiClient.post<OcrExtractionResult>(
        '/api/v1/guard/parcels/ocr-upload',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total && onProgress) {
              onProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        }
      );
      cacheOcrResult(response.data);
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async retryUnidentifiedIdentification(
    item: UnidentifiedParcel
  ): Promise<OcrExtractionResult> {
    if (APP_CONFIG.useMockApi) {
      const currentGuard = getMockCurrentUser();
      const directory = getMockResidentsDirectory(currentGuard?.propertyId);

      let extracted: ParsedLabelFields = {
        extractedName: item.extractedName || '',
        extractedPhone: item.extractedPhone || '',
        extractedAddress: item.extractedAddress || '',
        extractedFlatNumber: '',
        courierCompany: '',
        trackingNumber: '',
      };

      if (item.imageUrl && Platform.OS === 'web') {
        try {
          extracted = await runLocalTesseractOcr(item.imageUrl);
        } catch {
          // Fallback to previously extracted fields if OCR cannot re-run
        }
      }

      const { matchType, matchedResidents, confidence } =
        matchResidentsAgainstExtracted(extracted, directory);

      const result: OcrExtractionResult = {
        parcelId: item.parcelId,
        imageUrl: item.imageUrl || '',
        extractedName: extracted.extractedName,
        extractedPhone: extracted.extractedPhone,
        extractedAddress: extracted.extractedAddress,
        extractedFlatNumber: extracted.extractedFlatNumber,
        courierCompany: extracted.courierCompany,
        trackingNumber: extracted.trackingNumber,
        confidence,
        matchType,
        matchedResidents,
        receivedDate: item.receivedDate,
        receivedTime: item.receivedTime,
      };
      cacheOcrResult(result);
      return result;
    }

    try {
      const response = await apiClient.post<OcrExtractionResult>(
        `/api/v1/guard/parcels/unidentified/${encodeURIComponent(item.id)}/retry`
      );
      cacheOcrResult(response.data);
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async moveToUnidentifiedQueue(params: {
    parcelId: string;
    imageUrl: string;
    extractedName?: string;
    extractedPhone?: string;
    extractedAddress?: string;
    reason: string;
  }): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      const currentGuard = getMockCurrentUser();
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      addMockUnidentified({
        id: `unid-${Date.now().toString().slice(-4)}`,
        parcelId: params.parcelId,
        referenceId: params.parcelId.toUpperCase(),
        propertyId: currentGuard?.propertyId,
        imageUrl: params.imageUrl,
        extractedName: params.extractedName,
        extractedPhone: params.extractedPhone,
        extractedAddress: params.extractedAddress,
        receivedDate: dateStr,
        receivedTime: now.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        identificationStatus: 'UNIDENTIFIED',
        reason: params.reason,
      });
      return;
    }

    try {
      await apiClient.post(
        `/api/v1/guard/parcels/${encodeURIComponent(params.parcelId)}/unidentified`,
        { reason: params.reason }
      );
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
