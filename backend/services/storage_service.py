import base64
import os
import uuid
import httpx

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "parcel-images")


async def upload_parcel_image(
    image_bytes: bytes, content_type: str, parcel_id: str
) -> str:
    """
    Uploads the original parcel photograph to Supabase Storage and returns its public URL.
    Falls back to a base64 data URI only if Supabase Storage credentials are not configured yet.
    """
    ext = "png" if "png" in (content_type or "").lower() else "jpg"
    object_path = f"parcels/{parcel_id}_{uuid.uuid4().hex[:8]}.{ext}"

    if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
        upload_url = f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_STORAGE_BUCKET}/{object_path}"
        headers = {
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Content-Type": content_type or "image/jpeg",
            "x-upsert": "true",
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(upload_url, content=image_bytes, headers=headers)
            if resp.status_code in (200, 201):
                return f"{SUPABASE_URL}/storage/v1/object/public/{SUPABASE_STORAGE_BUCKET}/{object_path}"

    encoded = base64.b64encode(image_bytes).decode("utf-8")
    mime = content_type or "image/jpeg"
    return f"data:{mime};base64,{encoded}"
