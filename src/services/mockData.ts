import {
  AppNotification,
  Parcel,
  ResidentSummary,
  UnidentifiedParcel,
} from '../types';

// Starts completely empty: data begins only when users sign up and guards capture parcels.
export const INITIAL_MOCK_PARCELS: Parcel[] = [];
export const INITIAL_MOCK_UNIDENTIFIED: UnidentifiedParcel[] = [];
export const INITIAL_MOCK_NOTIFICATIONS: AppNotification[] = [];
export const INITIAL_MOCK_RESIDENTS_DIRECTORY: ResidentSummary[] = [];
