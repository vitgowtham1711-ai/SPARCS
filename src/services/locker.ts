import { APP_CONFIG } from '../constants/config';
import { LockerAssignmentPayload, Parcel } from '../types';
import { apiClient, normalizeApiError } from './api';
import { getMockCurrentUser } from './auth';
import { addMockNotification } from './notifications';
import { getMockParcels, removeMockUnidentified, upsertMockParcel } from './parcel';
import { getMockResidentsDirectory } from './resident';

export const lockerService = {
  /**
   * Submit and confirm parcel storage for the matched resident.
   * Sets status to READY_FOR_COLLECTION and notifies the resident.
   */
  async confirmLockerStorage(payload: LockerAssignmentPayload): Promise<Parcel> {
    if (!payload.physicalStorageConfirmed) {
      throw {
        status: 400,
        code: 'UNKNOWN_ERROR',
        message: 'Parcel submission confirmation is required.',
      };
    }

    if (APP_CONFIG.useMockApi) {
      const currentGuard = getMockCurrentUser();
      const existing = getMockParcels().find((p) => p.id === payload.parcelId);
      const resident = getMockResidentsDirectory(currentGuard?.propertyId).find(
        (r) => r.id === payload.residentId
      );
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      const nowStr = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const updated: Parcel = {
        ...(existing ?? {
          id: payload.parcelId,
          parcelCode: payload.parcelId.toUpperCase(),
          receivedDate: dateStr,
          receivedTime: nowStr,
        }),
        status: 'READY_FOR_COLLECTION',
        guardId: currentGuard?.id ?? existing?.guardId,
        propertyId: currentGuard?.propertyId ?? existing?.propertyId,
        residentId: payload.residentId,
        residentName: resident?.fullName ?? existing?.residentName ?? 'Resident',
        residentPhoneMasked: resident?.phoneMasked ?? existing?.residentPhoneMasked,
        lockerRoom: null,
        lockerNumber: null,
        storageNotes: payload.notes?.trim() || null,
        storageConfirmed: true,
        storageConfirmedAt: `${dateStr}, ${nowStr}`,
        collectionInstructions:
          'Visit the parcel desk to collect your parcel after guard verification.',
      };

      upsertMockParcel(updated);
      removeMockUnidentified(payload.parcelId);

      addMockNotification({
        id: `notif-${Date.now()}`,
        type: 'parcel_ready',
        title: 'Parcel Ready for Collection',
        message: `Parcel ${updated.parcelCode} has been received and is ready for collection.`,
        date: dateStr,
        time: nowStr,
        isRead: false,
        parcelId: updated.id,
      });

      return updated;
    }

    try {
      const response = await apiClient.post<Parcel>(
        `/api/v1/guard/parcels/${encodeURIComponent(payload.parcelId)}/store`,
        {
          resident_id: payload.residentId,
          notes: payload.notes?.trim() || undefined,
          physical_storage_confirmed: payload.physicalStorageConfirmed,
        }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};
