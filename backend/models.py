from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # guard | resident
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    identifier: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    property_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    property_name: Mapped[str] = mapped_column(String(120), nullable=False)
    flat_or_room_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    expo_push_token: Mapped[str | None] = mapped_column(String(255), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Parcel(Base):
    __tablename__ = "parcels"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    parcel_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    resident_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id"), nullable=True, index=True)
    guard_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id"), nullable=True)
    property_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    ocr_recipient_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ocr_phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ocr_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    ocr_flat_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    courier_company: Mapped[str | None] = mapped_column(String(120), nullable=True)
    tracking_number: Mapped[str | None] = mapped_column(String(120), nullable=True)
    ocr_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    received_date: Mapped[str] = mapped_column(String(64), nullable=False)
    received_time: Mapped[str] = mapped_column(String(32), nullable=False)
    storage_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    storage_confirmed_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    storage_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    collected_date: Mapped[str | None] = mapped_column(String(64), nullable=True)
    collected_time: Mapped[str | None] = mapped_column(String(32), nullable=True)
    collection_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    unidentified_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    date: Mapped[str] = mapped_column(String(64), nullable=False)
    time: Mapped[str] = mapped_column(String(32), nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    parcel_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DeliveryOtp(Base):
    __tablename__ = "delivery_otps"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    resident_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    otp_code: Mapped[str] = mapped_column(String(16), nullable=False)
    tracking_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="SUBMITTED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    actor_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    parcel_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
