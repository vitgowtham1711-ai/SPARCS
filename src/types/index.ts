export type UserRole = 'guard' | 'resident';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone?: string;
  /** Resident registration ID or Guard badge/employee ID */
  identifier: string;
  propertyId: string;
  propertyName: string;
  flatOrRoomNumber?: string;
  avatarUrl?: string | null;
}

export interface ResidentSummary {
  id: string;
  registrationId: string;
  fullName: string;
  phoneMasked: string;
  phoneNormalized?: string;
  flatOrRoomNumber: string;
  propertyId: string;
  propertyName: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  propertyName?: string;
  flatOrRoomNumber?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface LoginCredentials {
  identifier: string; // email for resident, guard ID or email for guard
  password: string;
  expectedRole: UserRole;
}

export interface RegisterResidentPayload {
  fullName: string;
  email: string;
  phone: string;
  propertyName: string;
  flatOrRoomNumber: string;
  registrationId?: string;
  password: string;
}

export interface RegisterGuardPayload {
  fullName: string;
  guardId: string;
  email: string;
  phone: string;
  propertyName: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
}

export interface LoginResponse {
  tokens: AuthTokens;
  user: AuthenticatedUser;
}

export type ParcelStatus =
  | 'RECEIVED'
  | 'PENDING_IDENTIFICATION'
  | 'UNIDENTIFIED'
  | 'IDENTIFIED'
  | 'READY_FOR_COLLECTION'
  | 'COLLECTED';

export interface Parcel {
  id: string;
  parcelCode: string;
  status: ParcelStatus;
  residentId?: string | null;
  residentName?: string | null;
  residentPhoneMasked?: string | null;
  guardId?: string | null;
  propertyId?: string | null;
  /** Original parcel label photograph captured by the Guard */
  imageUrl?: string | null;
  ocrRecipientName?: string | null;
  ocrPhone?: string | null;
  ocrAddress?: string | null;
  courierCompany?: string | null;
  trackingNumber?: string | null;
  ocrConfidence?: number | null;
  receivedDate: string;
  receivedTime: string;
  lockerRoom?: string | null;
  lockerNumber?: string | null;
  storageConfirmed?: boolean;
  storageConfirmedAt?: string | null;
  storageNotes?: string | null;
  collectedDate?: string | null;
  collectedTime?: string | null;
  collectionInstructions?: string | null;
  weightKg?: number | null;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
}

export type OcrMatchType =
  | 'exact'
  | 'multiple'
  | 'low_confidence'
  | 'no_match'
  | 'ocr_failed';

export interface OcrExtractionResult {
  parcelId: string;
  imageUrl: string;
  extractedName: string;
  extractedPhone: string;
  extractedAddress: string;
  extractedFlatNumber: string;
  courierCompany: string;
  trackingNumber: string;
  confidence: number;
  matchType: OcrMatchType;
  matchedResidents: ResidentSummary[];
  receivedDate: string;
  receivedTime: string;
}

export interface GuardDashboardStats {
  todayReceived: number;
  identified: number;
  unidentified: number;
  collected: number;
}

export interface LockerAssignmentPayload {
  parcelId: string;
  residentId: string;
  lockerRoom?: string;
  lockerNumber?: string;
  notes?: string;
  physicalStorageConfirmed: boolean;
}

export interface CollectionVerificationPayload {
  parcelId: string;
  verificationNote?: string;
  handoverConfirmed: boolean;
}

export interface UnidentifiedParcel {
  id: string;
  parcelId: string;
  referenceId: string;
  propertyId?: string | null;
  imageUrl?: string | null;
  extractedName?: string | null;
  extractedPhone?: string | null;
  extractedAddress?: string | null;
  receivedDate: string;
  receivedTime: string;
  identificationStatus: string;
  reason?: string | null;
}

export interface DeliveryOtpRequest {
  otp: string;
  trackingId?: string;
}

export interface DeliveryOtpResponse {
  success: boolean;
  message: string;
  expiresAt?: string;
}

export type NotificationType =
  | 'parcel_received'
  | 'parcel_stored'
  | 'parcel_ready'
  | 'parcel_collected'
  | 'unidentified_parcel_alert'
  | 'delivery_otp_submitted'
  | 'system_announcement';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  date: string;
  time: string;
  isRead: boolean;
  parcelId?: string | null;
}

export interface ApiError {
  status: number;
  code:
    | 'INVALID_CREDENTIALS'
    | 'ROLE_MISMATCH'
    | 'SESSION_EXPIRED'
    | 'INVALID_OTP'
    | 'EXPIRED_OTP'
    | 'NETWORK_ERROR'
    | 'NOT_CONFIGURED'
    | 'SERVER_ERROR'
    | 'UNKNOWN_ERROR';
  message: string;
}
