import os
import re
import uuid
from datetime import datetime
from typing import Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from models import AuditLog, DeliveryOtp, Notification, Parcel, User
from security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_guard,
    require_resident,
    verify_password,
)
from services.ocr_service import (
    extract_label_with_openrouter,
    mask_phone,
    match_residents,
    serialize_resident_summary,
)
from services.storage_service import upload_parcel_image

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SPARCS Backend API", version="1.0.0")

cors_origins = os.getenv("CORS_ORIGINS", "*")
allow_origins = ["*"] if cors_origins == "*" else [o.strip() for o in cors_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def to_property_id(property_name: str) -> str:
    return "prop-" + re.sub(r"[^a-z0-9]+", "-", property_name.strip().lower()).strip("-")


def now_date_time() -> tuple[str, str]:
    now = datetime.now()
    return now.strftime("%d %B %Y"), now.strftime("%I:%M %p")


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "role": user.role,
        "fullName": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "identifier": user.identifier,
        "propertyId": user.property_id,
        "propertyName": user.property_name,
        "flatOrRoomNumber": user.flat_or_room_number,
        "avatarUrl": user.avatar_url,
    }


def serialize_parcel(parcel: Parcel, db: Session) -> dict:
    resident = (
        db.query(User).filter(User.id == parcel.resident_id).first()
        if parcel.resident_id
        else None
    )
    return {
        "id": parcel.id,
        "parcelCode": parcel.parcel_code,
        "status": parcel.status,
        "residentId": parcel.resident_id,
        "residentName": resident.full_name if resident else parcel.ocr_recipient_name,
        "residentPhoneMasked": mask_phone(resident.phone) if resident else None,
        "guardId": parcel.guard_id,
        "propertyId": parcel.property_id,
        "imageUrl": parcel.image_url,
        "ocrRecipientName": parcel.ocr_recipient_name,
        "ocrPhone": parcel.ocr_phone,
        "ocrAddress": parcel.ocr_address,
        "courierCompany": parcel.courier_company,
        "trackingNumber": parcel.tracking_number,
        "ocrConfidence": parcel.ocr_confidence,
        "receivedDate": parcel.received_date,
        "receivedTime": parcel.received_time,
        "storageConfirmed": parcel.storage_confirmed,
        "storageConfirmedAt": parcel.storage_confirmed_at,
        "storageNotes": parcel.storage_notes,
        "collectedDate": parcel.collected_date,
        "collectedTime": parcel.collected_time,
        "collectionInstructions": parcel.collection_instructions,
    }


def serialize_unidentified(parcel: Parcel) -> dict:
    return {
        "id": parcel.id,
        "parcelId": parcel.id,
        "referenceId": parcel.parcel_code,
        "propertyId": parcel.property_id,
        "imageUrl": parcel.image_url,
        "extractedName": parcel.ocr_recipient_name,
        "extractedPhone": parcel.ocr_phone,
        "extractedAddress": parcel.ocr_address,
        "receivedDate": parcel.received_date,
        "receivedTime": parcel.received_time,
        "identificationStatus": "UNIDENTIFIED",
        "reason": parcel.unidentified_reason,
    }


def serialize_notification(n: Notification) -> dict:
    return {
        "id": n.id,
        "type": n.type,
        "title": n.title,
        "message": n.message,
        "date": n.date,
        "time": n.time,
        "isRead": n.is_read,
        "parcelId": n.parcel_id,
    }


def add_audit(db: Session, actor_id: str, action: str, parcel_id: Optional[str] = None, details: Optional[str] = None):
    db.add(
        AuditLog(
            id=f"aud-{uuid.uuid4().hex[:12]}",
            actor_id=actor_id,
            action=action,
            parcel_id=parcel_id,
            details=details,
        )
    )


# ─── REQUEST SCHEMAS ────────────────────────────────────────────────────────

class ResidentRegisterIn(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    property_name: str
    flat_or_room_number: str
    registration_id: Optional[str] = None
    password: str


class GuardRegisterIn(BaseModel):
    full_name: str
    guard_id: str
    email: EmailStr
    phone: str
    property_name: str
    password: str


class LoginIn(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None
    password: str
    role: Optional[str] = None


class ForgotPasswordIn(BaseModel):
    identifier: str
    role: str


class ChangePasswordIn(BaseModel):
    currentPassword: str
    newPassword: str


class UpdateProfileIn(BaseModel):
    fullName: Optional[str] = None
    phone: Optional[str] = None
    propertyName: Optional[str] = None
    flatOrRoomNumber: Optional[str] = None


class StoreParcelIn(BaseModel):
    resident_id: str
    notes: Optional[str] = None
    physical_storage_confirmed: bool


class UnidentifiedReasonIn(BaseModel):
    reason: str


class ReassignUnidentifiedIn(BaseModel):
    resident_id: str


class CollectParcelIn(BaseModel):
    verification_note: Optional[str] = None
    handover_confirmed: bool


class DeliveryOtpIn(BaseModel):
    otp: str
    tracking_id: Optional[str] = None


class PushTokenIn(BaseModel):
    token: str
    platform: str


# ─── HEALTH ─────────────────────────────────────────────────────────────────

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "sparcs-fastapi"}


# ─── AUTHENTICATION ─────────────────────────────────────────────────────────

@app.post("/api/v1/auth/resident/register")
def register_resident(payload: ResidentRegisterIn, db: Session = Depends(get_db)):
    email_lower = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_lower).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    reg_id = (
        payload.registration_id.strip().upper()
        if payload.registration_id and payload.registration_id.strip()
        else f"SPARCS-{uuid.uuid4().hex[:6].upper()}"
    )
    user = User(
        id=f"res-{uuid.uuid4().hex[:10]}",
        role="resident",
        full_name=payload.full_name.strip(),
        email=email_lower,
        phone=payload.phone.strip(),
        identifier=reg_id,
        property_id=to_property_id(payload.property_name),
        property_name=payload.property_name.strip(),
        flat_or_room_number=payload.flat_or_room_number.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return {
        "tokens": {"accessToken": token, "tokenType": "bearer"},
        "user": serialize_user(user),
    }


@app.post("/api/v1/auth/guard/register")
def register_guard(payload: GuardRegisterIn, db: Session = Depends(get_db)):
    email_lower = payload.email.strip().lower()
    guard_id_upper = payload.guard_id.strip().upper()

    if db.query(User).filter(or_(User.email == email_lower, User.identifier == guard_id_upper)).first():
        raise HTTPException(status_code=409, detail="A guard account with this email or Guard ID already exists.")

    user = User(
        id=f"grd-{uuid.uuid4().hex[:10]}",
        role="guard",
        full_name=payload.full_name.strip(),
        email=email_lower,
        phone=payload.phone.strip(),
        identifier=guard_id_upper,
        property_id=to_property_id(payload.property_name),
        property_name=payload.property_name.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return {
        "tokens": {"accessToken": token, "tokenType": "bearer"},
        "user": serialize_user(user),
    }


def _handle_role_login(payload: LoginIn, expected_role: str, db: Session):
    raw_ident = (payload.identifier or payload.email or "").strip()
    if not raw_ident:
        raise HTTPException(status_code=400, detail="Login identifier is required.")

    user = (
        db.query(User)
        .filter(
            or_(
                User.email == raw_ident.lower(),
                User.identifier == raw_ident.upper(),
            )
        )
        .first()
    )

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    if user.role != expected_role:
        raise HTTPException(
            status_code=403,
            detail=f"This account belongs to a {user.role}. Please use the {user.role} login screen.",
        )

    token = create_access_token(user.id, user.role)
    return {
        "tokens": {"accessToken": token, "tokenType": "bearer"},
        "user": serialize_user(user),
    }


@app.post("/api/v1/auth/guard/login")
def guard_login(payload: LoginIn, db: Session = Depends(get_db)):
    return _handle_role_login(payload, "guard", db)


@app.post("/api/v1/auth/resident/login")
def resident_login(payload: LoginIn, db: Session = Depends(get_db)):
    return _handle_role_login(payload, "resident", db)


@app.get("/api/v1/auth/me")
def get_me(user: User = Depends(get_current_user)):
    return serialize_user(user)


@app.post("/api/v1/auth/logout")
def logout():
    return {"message": "Logged out"}


@app.post("/api/v1/auth/forgot-password")
def forgot_password(payload: ForgotPasswordIn):
    return {
        "message": f"If an account exists for {payload.identifier.strip()}, password reset instructions have been initiated."
    }


@app.post("/api/v1/auth/change-password")
def change_password(
    payload: ChangePasswordIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.currentPassword, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = hash_password(payload.newPassword)
    db.commit()
    return {"message": "Password updated successfully."}


# ─── PROFILE ────────────────────────────────────────────────────────────────

@app.get("/api/v1/profile")
def get_profile(user: User = Depends(get_current_user)):
    return serialize_user(user)


@app.put("/api/v1/profile")
def update_profile(
    payload: UpdateProfileIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.fullName:
        user.full_name = payload.fullName.strip()
    if payload.phone:
        user.phone = payload.phone.strip()
    if payload.propertyName:
        user.property_name = payload.propertyName.strip()
        user.property_id = to_property_id(payload.propertyName)
    if payload.flatOrRoomNumber is not None:
        user.flat_or_room_number = payload.flatOrRoomNumber.strip()
    db.commit()
    db.refresh(user)
    return serialize_user(user)


# ─── GUARD ROUTES (PROPERTY-ISOLATED) ───────────────────────────────────────

@app.get("/api/v1/guard/dashboard/stats")
def guard_stats(guard: User = Depends(require_guard), db: Session = Depends(get_db)):
    parcels = db.query(Parcel).filter(Parcel.property_id == guard.property_id).all()
    identified = sum(1 for p in parcels if p.status in ("IDENTIFIED", "READY_FOR_COLLECTION"))
    unidentified = sum(1 for p in parcels if p.status == "UNIDENTIFIED")
    collected = sum(1 for p in parcels if p.status == "COLLECTED")
    return {
        "todayReceived": identified + unidentified + collected,
        "identified": identified,
        "unidentified": unidentified,
        "collected": collected,
    }


@app.post("/api/v1/guard/parcels/ocr-upload")
async def ocr_upload_parcel(
    image: UploadFile = File(...),
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image uploaded.")

    parcel_id = f"sp-{uuid.uuid4().hex[:6]}"
    parcel_code = parcel_id.upper()
    date_str, time_str = now_date_time()

    image_url = await upload_parcel_image(
        image_bytes, image.content_type or "image/jpeg", parcel_id
    )
    extracted = await extract_label_with_openrouter(
        image_bytes, image.content_type or "image/jpeg"
    )

    residents = (
        db.query(User)
        .filter(User.role == "resident", User.property_id == guard.property_id)
        .all()
    )
    match = match_residents(extracted, residents)

    parcel = Parcel(
        id=parcel_id,
        parcel_code=parcel_code,
        status="PENDING_IDENTIFICATION",
        guard_id=guard.id,
        property_id=guard.property_id,
        image_url=image_url,
        ocr_recipient_name=extracted["extractedName"],
        ocr_phone=extracted["extractedPhone"],
        ocr_address=extracted["extractedAddress"],
        ocr_flat_number=extracted["extractedFlatNumber"],
        courier_company=extracted["courierCompany"] or None,
        tracking_number=extracted["trackingNumber"] or None,
        ocr_confidence=match["confidence"],
        received_date=date_str,
        received_time=time_str,
    )
    db.add(parcel)
    add_audit(db, guard.id, "OCR_UPLOAD", parcel_id)
    db.commit()

    return {
        "parcelId": parcel.id,
        "imageUrl": parcel.image_url,
        "extractedName": extracted["extractedName"],
        "extractedPhone": extracted["extractedPhone"],
        "extractedAddress": extracted["extractedAddress"],
        "extractedFlatNumber": extracted["extractedFlatNumber"],
        "courierCompany": extracted["courierCompany"],
        "trackingNumber": extracted["trackingNumber"],
        "confidence": match["confidence"],
        "matchType": match["matchType"],
        "matchedResidents": match["matchedResidents"],
        "receivedDate": parcel.received_date,
        "receivedTime": parcel.received_time,
    }


@app.get("/api/v1/guard/residents/search")
def search_residents(
    q: str = Query(""),
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    query_str = q.strip().lower()
    if not query_str:
        return []
    residents = (
        db.query(User)
        .filter(User.role == "resident", User.property_id == guard.property_id)
        .all()
    )
    matched = [
        r
        for r in residents
        if query_str in r.full_name.lower()
        or query_str in (r.flat_or_room_number or "").lower()
        or query_str in r.identifier.lower()
        or query_str in r.phone.lower()
    ]
    return [serialize_resident_summary(r) for r in matched]


@app.post("/api/v1/guard/parcels/{parcel_id}/store")
def confirm_parcel_submission(
    parcel_id: str,
    payload: StoreParcelIn,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    if not payload.physical_storage_confirmed:
        raise HTTPException(status_code=400, detail="Confirmation is required.")

    parcel = (
        db.query(Parcel)
        .filter(Parcel.id == parcel_id, Parcel.property_id == guard.property_id)
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")

    resident = (
        db.query(User)
        .filter(
            User.id == payload.resident_id,
            User.role == "resident",
            User.property_id == guard.property_id,
        )
        .first()
    )
    if not resident:
        raise HTTPException(status_code=404, detail="Resident not found in this property.")

    date_str, time_str = now_date_time()
    parcel.resident_id = resident.id
    parcel.status = "READY_FOR_COLLECTION"
    parcel.storage_confirmed = True
    parcel.storage_confirmed_at = f"{date_str}, {time_str}"
    parcel.storage_notes = payload.notes
    parcel.collection_instructions = (
        "Visit the parcel desk to collect your parcel after guard verification."
    )

    db.add(
        Notification(
            id=f"notif-{uuid.uuid4().hex[:10]}",
            user_id=resident.id,
            type="parcel_ready",
            title="Parcel Ready for Collection",
            message=f"Parcel {parcel.parcel_code} has been received and is ready for collection.",
            date=date_str,
            time=time_str,
            is_read=False,
            parcel_id=parcel.id,
        )
    )
    add_audit(db, guard.id, "CONFIRM_PARCEL", parcel.id, f"Assigned to {resident.id}")
    db.commit()
    db.refresh(parcel)
    return serialize_parcel(parcel, db)


@app.post("/api/v1/guard/parcels/{parcel_id}/unidentified")
def mark_unidentified(
    parcel_id: str,
    payload: UnidentifiedReasonIn,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    parcel = (
        db.query(Parcel)
        .filter(Parcel.id == parcel_id, Parcel.property_id == guard.property_id)
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")
    parcel.status = "UNIDENTIFIED"
    parcel.unidentified_reason = payload.reason
    add_audit(db, guard.id, "MARK_UNIDENTIFIED", parcel.id, payload.reason)
    db.commit()
    return {"message": "Parcel moved to unidentified queue."}


@app.get("/api/v1/guard/parcels/unidentified")
def list_unidentified(guard: User = Depends(require_guard), db: Session = Depends(get_db)):
    parcels = (
        db.query(Parcel)
        .filter(Parcel.property_id == guard.property_id, Parcel.status == "UNIDENTIFIED")
        .order_by(Parcel.created_at.desc())
        .all()
    )
    return [serialize_unidentified(p) for p in parcels]


@app.post("/api/v1/guard/parcels/unidentified/{parcel_id}/retry")
def retry_unidentified(
    parcel_id: str,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    parcel = (
        db.query(Parcel)
        .filter(Parcel.id == parcel_id, Parcel.property_id == guard.property_id)
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")

    residents = (
        db.query(User)
        .filter(User.role == "resident", User.property_id == guard.property_id)
        .all()
    )
    extracted = {
        "extractedName": parcel.ocr_recipient_name or "",
        "extractedPhone": parcel.ocr_phone or "",
        "extractedFlatNumber": parcel.ocr_flat_number or "",
        "extractedAddress": parcel.ocr_address or "",
        "courierCompany": parcel.courier_company or "",
        "trackingNumber": parcel.tracking_number or "",
    }
    match = match_residents(extracted, residents)
    return {
        "parcelId": parcel.id,
        "imageUrl": parcel.image_url or "",
        "extractedName": extracted["extractedName"],
        "extractedPhone": extracted["extractedPhone"],
        "extractedAddress": extracted["extractedAddress"],
        "extractedFlatNumber": extracted["extractedFlatNumber"],
        "courierCompany": extracted["courierCompany"],
        "trackingNumber": extracted["trackingNumber"],
        "confidence": match["confidence"],
        "matchType": match["matchType"],
        "matchedResidents": match["matchedResidents"],
        "receivedDate": parcel.received_date,
        "receivedTime": parcel.received_time,
    }


@app.post("/api/v1/guard/parcels/unidentified/{parcel_id}/assign")
def assign_unidentified(
    parcel_id: str,
    payload: ReassignUnidentifiedIn,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    parcel = (
        db.query(Parcel)
        .filter(Parcel.id == parcel_id, Parcel.property_id == guard.property_id)
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")

    resident = (
        db.query(User)
        .filter(
            User.id == payload.resident_id,
            User.role == "resident",
            User.property_id == guard.property_id,
        )
        .first()
    )
    if not resident:
        raise HTTPException(status_code=404, detail="Resident not found.")

    parcel.resident_id = resident.id
    parcel.status = "IDENTIFIED"
    parcel.unidentified_reason = None
    add_audit(db, guard.id, "REASSIGN_UNIDENTIFIED", parcel.id, f"Assigned to {resident.id}")
    db.commit()
    db.refresh(parcel)
    return serialize_parcel(parcel, db)


@app.delete("/api/v1/guard/parcels/{parcel_id}")
def discard_pending_parcel(
    parcel_id: str,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    parcel = (
        db.query(Parcel)
        .filter(
            Parcel.id == parcel_id,
            Parcel.property_id == guard.property_id,
            Parcel.status == "PENDING_IDENTIFICATION",
        )
        .first()
    )
    if parcel:
        db.delete(parcel)
        db.commit()
    return {"message": "Pending parcel discarded"}


@app.get("/api/v1/guard/parcels")
def guard_parcels(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    q = db.query(Parcel).filter(
        Parcel.property_id == guard.property_id,
        Parcel.status.notin_(["UNIDENTIFIED", "PENDING_IDENTIFICATION"]),
    )
    if status and status != "ALL":
        if status == "IDENTIFIED":
            q = q.filter(Parcel.status.in_(["IDENTIFIED", "READY_FOR_COLLECTION"]))
        else:
            q = q.filter(Parcel.status == status)

    parcels = q.order_by(Parcel.created_at.desc()).all()
    serialized = [serialize_parcel(p, db) for p in parcels]

    if search and search.strip():
        s = search.strip().lower()
        serialized = [
            p
            for p in serialized
            if s in p["parcelCode"].lower()
            or s in (p["residentName"] or "").lower()
            or s in (p["residentPhoneMasked"] or "").lower()
            or s in (p["ocrPhone"] or "").lower()
        ]
    return serialized


@app.post("/api/v1/guard/parcels/{parcel_id}/collect")
def collect_parcel(
    parcel_id: str,
    payload: CollectParcelIn,
    guard: User = Depends(require_guard),
    db: Session = Depends(get_db),
):
    if not payload.handover_confirmed:
        raise HTTPException(status_code=400, detail="Handover confirmation is required.")

    parcel = (
        db.query(Parcel)
        .filter(Parcel.id == parcel_id, Parcel.property_id == guard.property_id)
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")

    date_str, time_str = now_date_time()
    parcel.status = "COLLECTED"
    parcel.collected_date = date_str
    parcel.collected_time = time_str

    if parcel.resident_id:
        db.add(
            Notification(
                id=f"notif-{uuid.uuid4().hex[:10]}",
                user_id=parcel.resident_id,
                type="parcel_collected",
                title="Parcel Collection Completed",
                message=f"Parcel {parcel.parcel_code} has been collected.",
                date=date_str,
                time=time_str,
                is_read=False,
                parcel_id=parcel.id,
            )
        )

    add_audit(db, guard.id, "MARK_COLLECTED", parcel.id, payload.verification_note)
    db.commit()
    db.refresh(parcel)
    return serialize_parcel(parcel, db)


# ─── RESIDENT & SHARED PARCEL ROUTES ────────────────────────────────────────

@app.get("/api/v1/resident/parcels")
def resident_parcels(resident: User = Depends(require_resident), db: Session = Depends(get_db)):
    parcels = (
        db.query(Parcel)
        .filter(Parcel.resident_id == resident.id)
        .order_by(Parcel.created_at.desc())
        .all()
    )
    return [serialize_parcel(p, db) for p in parcels]


@app.get("/api/v1/resident/parcels/ready")
def resident_ready_parcels(resident: User = Depends(require_resident), db: Session = Depends(get_db)):
    parcels = (
        db.query(Parcel)
        .filter(
            Parcel.resident_id == resident.id,
            Parcel.status == "READY_FOR_COLLECTION",
        )
        .order_by(Parcel.created_at.desc())
        .all()
    )
    return [serialize_parcel(p, db) for p in parcels]


@app.get("/api/v1/resident/parcels/history")
def resident_history(resident: User = Depends(require_resident), db: Session = Depends(get_db)):
    parcels = (
        db.query(Parcel)
        .filter(Parcel.resident_id == resident.id, Parcel.status == "COLLECTED")
        .order_by(Parcel.created_at.desc())
        .all()
    )
    return [serialize_parcel(p, db) for p in parcels]


@app.post("/api/v1/resident/otp/delivery")
def submit_delivery_otp(
    payload: DeliveryOtpIn,
    resident: User = Depends(require_resident),
    db: Session = Depends(get_db),
):
    otp_clean = payload.otp.strip()
    if not re.fullmatch(r"\d{6}", otp_clean):
        raise HTTPException(status_code=400, detail="OTP must be a 6-digit code.")

    record = DeliveryOtp(
        id=f"otp-{uuid.uuid4().hex[:10]}",
        resident_id=resident.id,
        otp_code=otp_clean,
        tracking_id=payload.tracking_id,
    )
    db.add(record)
    db.commit()
    return {"success": True, "message": "Delivery OTP submitted and recorded."}


@app.get("/api/v1/parcels/{parcel_id}")
def get_parcel_detail(
    parcel_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parcel = db.query(Parcel).filter(Parcel.id == parcel_id).first()
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")

    if user.role == "guard" and parcel.property_id != user.property_id:
        raise HTTPException(status_code=403, detail="Not authorized for this property.")
    if user.role == "resident" and parcel.resident_id != user.id:
        raise HTTPException(status_code=403, detail="Not authorized for this parcel.")

    return serialize_parcel(parcel, db)


# ─── NOTIFICATIONS ──────────────────────────────────────────────────────────

@app.get("/api/v1/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return [serialize_notification(n) for n in items]


@app.patch("/api/v1/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if item:
        item.is_read = True
        db.commit()
    return {"message": "Marked as read"}


@app.post("/api/v1/notifications/read-all")
def mark_all_notifications_read(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(Notification.user_id == user.id).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read"}


@app.post("/api/v1/notifications/push-token")
def register_push_token(
    payload: PushTokenIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.expo_push_token = payload.token
    db.commit()
    return {"message": "Push token registered"}
