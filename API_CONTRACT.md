# SPARCS Unified Mobile App — FastAPI & PostgreSQL API Contract

This document defines the complete backend API contract wired in `src/services/` for both **Guard** and **Resident** roles.
No FastAPI backend or PostgreSQL server is present in this workspace yet; all endpoints below are ready to be connected once your FastAPI service is running (set `EXPO_PUBLIC_USE_MOCK_API=false` and `EXPO_PUBLIC_API_BASE_URL` in `.env`).

## 1. Authentication & Role Verification
| Operation | Method | Endpoint | Request / Response |
|---|---|---|---|
| Guard Login | `POST` | `/api/v1/auth/guard/login` | `{ identifier, password, role: "guard" }` → `{ tokens: { accessToken, refreshToken? }, user }` |
| Resident Login | `POST` | `/api/v1/auth/resident/login` | `{ email, password, role: "resident" }` → `{ tokens: { accessToken, refreshToken? }, user }` |
| Validate Session | `GET` | `/api/v1/auth/me` | Header `Authorization: Bearer <jwt>` → `AuthenticatedUser` |
| Logout | `POST` | `/api/v1/auth/logout` | Invalidates session |
| Forgot Password | `POST` | `/api/v1/auth/forgot-password` | `{ identifier, role }` → `{ message }` |
| Change Password | `POST` | `/api/v1/auth/change-password` | `{ currentPassword, newPassword }` → `{ message }` |

## 2. Guard Parcel Intake, OCR & Manual Locker Storage
| Operation | Method | Endpoint | Request / Response |
|---|---|---|---|
| Dashboard Stats | `GET` | `/api/v1/guard/dashboard/stats` | `{ todayReceived, identified, unidentified, pending, readyForCollection, collected }` |
| Upload & OCR Scan | `POST` | `/api/v1/guard/parcels/ocr-upload` | `multipart/form-data` (`image`) → `OcrExtractionResult` (`matchType`, `matchedResidents`, `imageUrl`) |
| Search Residents | `GET` | `/api/v1/guard/residents/search?q=` | `ResidentSummary[]` (phone numbers masked) |
| Move to Unidentified | `POST` | `/api/v1/guard/parcels/{id}/unidentified` | `{ reason }` |
| Confirm Physical Storage | `POST` | `/api/v1/guard/parcels/{id}/store` | `{ resident_id, locker_room, locker_number, notes?, physical_storage_confirmed: true }` → `Parcel` (`READY_FOR_COLLECTION`) + triggers resident notification |
| Guard Parcel History | `GET` | `/api/v1/guard/parcels` | Query: `search`, `status` → `Parcel[]` |
| Unidentified Queue | `GET` | `/api/v1/guard/parcels/unidentified` | `UnidentifiedParcel[]` |
| Reassign Unidentified | `POST` | `/api/v1/guard/parcels/unidentified/{id}/assign` | `{ resident_id }` → `Parcel` (writes audit log) |
| Collection Handover | `POST` | `/api/v1/guard/parcels/{id}/collect` | `{ verification_note?, handover_confirmed: true }` → `Parcel` (`COLLECTED`) |

## 3. Resident Operations
| Operation | Method | Endpoint | Request / Response |
|---|---|---|---|
| Resident Parcels | `GET` | `/api/v1/resident/parcels` | `Parcel[]` (scoped to authenticated resident) |
| Ready Parcels | `GET` | `/api/v1/resident/parcels/ready` | `Parcel[]` (`READY_FOR_COLLECTION`) |
| Parcel Details | `GET` | `/api/v1/parcels/{id}` | `Parcel` (with authorized `imageUrl` reference) |
| Resident History | `GET` | `/api/v1/resident/parcels/history` | `Parcel[]` |
| Delivery OTP | `POST` | `/api/v1/resident/otp/delivery` | `{ otp, tracking_id? }` → `{ success, message }` |
| Notifications | `GET` | `/api/v1/notifications` | `AppNotification[]` |
| Mark Read | `PATCH` | `/api/v1/notifications/{id}/read` | `200 OK` |
| Register Push Token | `POST` | `/api/v1/notifications/push-token` | `{ token, platform }` |
| Profile | `GET` / `PUT` | `/api/v1/profile` | `AuthenticatedUser` |
