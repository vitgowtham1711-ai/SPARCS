import { APP_CONFIG } from '../constants/config';
import {
  CollectionVerificationPayload,
  DeliveryOtpRequest,
  DeliveryOtpResponse,
  GuardDashboardStats,
  Parcel,
  ParcelStatus,
  UnidentifiedParcel,
} from '../types';
import { apiClient, normalizeApiError } from './api';
import { getMockCurrentUser } from './auth';
import {
  INITIAL_MOCK_PARCELS,
  INITIAL_MOCK_UNIDENTIFIED,
} from './mockData';

// Shared in-memory store ONLY used when EXPO_PUBLIC_USE_MOCK_API=true
let mockParcels: Parcel[] = [...INITIAL_MOCK_PARCELS];
let mockUnidentified: UnidentifiedParcel[] = [...INITIAL_MOCK_UNIDENTIFIED];

export function getMockParcels(): Parcel[] {
  return mockParcels;
}

export function upsertMockParcel(parcel: Parcel): void {
  const idx = mockParcels.findIndex((p) => p.id === parcel.id);
  if (idx >= 0) {
    mockParcels[idx] = parcel;
  } else {
    mockParcels = [parcel, ...mockParcels];
  }
}

export function addMockUnidentified(item: UnidentifiedParcel): void {
  const exists = mockUnidentified.some((u) => u.parcelId === item.parcelId);
  if (!exists) {
    mockUnidentified = [item, ...mockUnidentified];
  }
}

export function removeMockUnidentified(id: string): void {
  mockUnidentified = mockUnidentified.filter((u) => u.id !== id && u.parcelId !== id);
}

export const parcelService = {
  // ─── RESIDENT OPERATIONS ───────────────────────────────────────────────

  async getResidentParcels(): Promise<Parcel[]> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      if (!current) return [];
      return mockParcels.filter((p) => p.residentId === current.id);
    }

    try {
      const response = await apiClient.get<Parcel[]>('/api/v1/resident/parcels');
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async getReadyParcels(): Promise<Parcel[]> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      if (!current) return [];
      return mockParcels.filter(
        (p) =>
          p.residentId === current.id && p.status === 'READY_FOR_COLLECTION'
      );
    }

    try {
      const response = await apiClient.get<Parcel[]>('/api/v1/resident/parcels/ready');
      return response.data.filter((p) => p.status === 'READY_FOR_COLLECTION');
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async getParcelById(parcelId: string): Promise<Parcel> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      const found = mockParcels.find(
        (p) => p.id === parcelId || p.parcelCode === parcelId
      );
      if (!found) {
        throw { status: 404, code: 'UNKNOWN_ERROR', message: 'Parcel record not found.' };
      }
      if (current?.role === 'guard' && found.propertyId !== current.propertyId) {
        throw { status: 403, code: 'ROLE_MISMATCH', message: 'Not authorized for this property.' };
      }
      if (current?.role === 'resident' && found.residentId !== current.id) {
        throw { status: 403, code: 'ROLE_MISMATCH', message: 'Not authorized for this parcel.' };
      }
      return found;
    }

    try {
      const response = await apiClient.get<Parcel>(
        `/api/v1/parcels/${encodeURIComponent(parcelId)}`
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async submitDeliveryOtp(payload: DeliveryOtpRequest): Promise<DeliveryOtpResponse> {
    if (APP_CONFIG.useMockApi) {
      const code = payload.otp.trim();
      if (code === '000000') {
        throw {
          status: 400,
          code: 'INVALID_OTP',
          message: 'Invalid OTP. Please verify the code from your courier.',
        };
      }
      if (code === '999999') {
        throw {
          status: 400,
          code: 'EXPIRED_OTP',
          message: 'This OTP has expired. Please request a new OTP from the courier.',
        };
      }
      return {
        success: true,
        message: 'Courier delivery OTP validated.',
      };
    }

    try {
      const response = await apiClient.post<DeliveryOtpResponse>(
        '/api/v1/resident/otp/delivery',
        {
          otp: payload.otp.trim(),
          ...(payload.trackingId?.trim() ? { tracking_id: payload.trackingId.trim() } : {}),
        }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async getCollectedHistory(params?: {
    fromDate?: string;
    toDate?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<Parcel[]> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      if (!current) return [];
      const list = mockParcels.filter(
        (p) => p.residentId === current.id && p.status === 'COLLECTED'
      );
      return params?.sortOrder === 'asc' ? [...list].reverse() : list;
    }

    try {
      const response = await apiClient.get<Parcel[]>('/api/v1/resident/parcels/history', {
        params,
      });
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  // ─── GUARD OPERATIONS (SCOPED BY PROPERTY) ─────────────────────────────

  async getGuardDashboardStats(): Promise<GuardDashboardStats> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      const propId = current?.propertyId;

      const propertyParcels = mockParcels.filter((p) => p.propertyId === propId);
      const propertyUnidentified = mockUnidentified.filter(
        (u) => u.propertyId === propId
      );

      const identified = propertyParcels.filter(
        (p) => p.status === 'IDENTIFIED' || p.status === 'READY_FOR_COLLECTION'
      ).length;
      const unidentified = propertyUnidentified.length;
      const collected = propertyParcels.filter(
        (p) => p.status === 'COLLECTED'
      ).length;

      return {
        todayReceived: identified + unidentified + collected,
        identified,
        unidentified,
        collected,
      };
    }

    try {
      const response = await apiClient.get<GuardDashboardStats>(
        '/api/v1/guard/dashboard/stats'
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async getGuardParcels(params?: {
    search?: string;
    status?: ParcelStatus | 'ALL';
  }): Promise<Parcel[]> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      let list = mockParcels.filter(
        (p) =>
          p.propertyId === current?.propertyId &&
          p.status !== 'PENDING_IDENTIFICATION' &&
          p.status !== 'UNIDENTIFIED'
      );

      if (params?.status && params.status !== 'ALL') {
        if (params.status === 'IDENTIFIED') {
          list = list.filter(
            (p) => p.status === 'IDENTIFIED' || p.status === 'READY_FOR_COLLECTION'
          );
        } else {
          list = list.filter((p) => p.status === params.status);
        }
      }
      if (params?.search?.trim()) {
        const q = params.search.trim().toLowerCase();
        list = list.filter(
          (p) =>
            p.parcelCode.toLowerCase().includes(q) ||
            (p.residentName?.toLowerCase().includes(q) ?? false) ||
            (p.residentPhoneMasked?.toLowerCase().includes(q) ?? false) ||
            (p.ocrPhone?.toLowerCase().includes(q) ?? false)
        );
      }
      return list;
    }

    try {
      const response = await apiClient.get<Parcel[]>('/api/v1/guard/parcels', {
        params: {
          search: params?.search?.trim() || undefined,
          status: params?.status && params.status !== 'ALL' ? params.status : undefined,
        },
      });
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async getUnidentifiedParcels(): Promise<UnidentifiedParcel[]> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      return mockUnidentified.filter((u) => u.propertyId === current?.propertyId);
    }

    try {
      const response = await apiClient.get<UnidentifiedParcel[]>(
        '/api/v1/guard/parcels/unidentified'
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async discardPendingParcel(parcelId: string): Promise<void> {
    if (APP_CONFIG.useMockApi) {
      mockParcels = mockParcels.filter(
        (p) => !(p.id === parcelId && p.status === 'PENDING_IDENTIFICATION')
      );
      return;
    }

    try {
      await apiClient.delete(`/api/v1/guard/parcels/${encodeURIComponent(parcelId)}`);
    } catch {
      // Ignore cleanup errors on cancel/retake
    }
  },

  async reassignUnidentifiedParcel(params: {
    unidentifiedId: string;
    residentId: string;
    residentName: string;
    residentPhoneMasked: string;
  }): Promise<Parcel> {
    if (APP_CONFIG.useMockApi) {
      const current = getMockCurrentUser();
      const item = mockUnidentified.find((u) => u.id === params.unidentifiedId);
      removeMockUnidentified(params.unidentifiedId);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      const timeStr = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const newParcel: Parcel = {
        id: item?.parcelId || `sp-${Date.now().toString().slice(-4)}`,
        parcelCode: item?.referenceId || `SP-${Date.now().toString().slice(-4)}`,
        status: 'IDENTIFIED',
        residentId: params.residentId,
        residentName: params.residentName,
        residentPhoneMasked: params.residentPhoneMasked,
        guardId: current?.id,
        propertyId: current?.propertyId,
        imageUrl: item?.imageUrl ?? null,
        ocrRecipientName: item?.extractedName ?? params.residentName,
        ocrPhone: item?.extractedPhone ?? null,
        ocrAddress: item?.extractedAddress ?? null,
        receivedDate: item?.receivedDate || dateStr,
        receivedTime: item?.receivedTime || timeStr,
      };
      upsertMockParcel(newParcel);
      return newParcel;
    }

    try {
      const response = await apiClient.post<Parcel>(
        `/api/v1/guard/parcels/unidentified/${encodeURIComponent(params.unidentifiedId)}/assign`,
        { resident_id: params.residentId }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },

  async verifyCollectionAndHandover(
    payload: CollectionVerificationPayload
  ): Promise<Parcel> {
    if (APP_CONFIG.useMockApi) {
      if (!payload.handoverConfirmed) {
        throw {
          status: 400,
          code: 'UNKNOWN_ERROR',
          message: 'Physical handover confirmation is required.',
        };
      }
      const existing = mockParcels.find((p) => p.id === payload.parcelId);
      if (!existing) {
        throw { status: 404, code: 'UNKNOWN_ERROR', message: 'Parcel not found.' };
      }
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      const updated: Parcel = {
        ...existing,
        status: 'COLLECTED',
        collectedDate: dateStr,
        collectedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      upsertMockParcel(updated);
      return updated;
    }

    try {
      const response = await apiClient.post<Parcel>(
        `/api/v1/guard/parcels/${encodeURIComponent(payload.parcelId)}/collect`,
        {
          verification_note: payload.verificationNote,
          handover_confirmed: payload.handoverConfirmed,
        }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
