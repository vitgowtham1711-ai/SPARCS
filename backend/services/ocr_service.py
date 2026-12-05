import base64
import json
import os
import re
import httpx
from models import User

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openrouter/free")


def normalize_phone_digits(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    return digits[-10:] if len(digits) > 10 else digits


def mask_phone(phone: str) -> str:
    cleaned = (phone or "").strip()
    if len(cleaned) <= 4:
        return cleaned
    return f"{cleaned[:3]} ••••• {cleaned[-4:]}"


def serialize_resident_summary(user: User) -> dict:
    return {
        "id": user.id,
        "registrationId": user.identifier,
        "fullName": user.full_name,
        "phoneMasked": mask_phone(user.phone),
        "flatOrRoomNumber": user.flat_or_room_number or "",
        "propertyId": user.property_id,
        "propertyName": user.property_name,
    }


async def extract_label_with_openrouter(
    image_bytes: bytes, content_type: str
) -> dict[str, str]:
    """
    Calls OpenRouter (default: openrouter/free) with the parcel photograph
    to extract structured shipping label fields.
    """
    if not OPENROUTER_API_KEY:
        return {
            "extractedName": "",
            "extractedPhone": "",
            "extractedFlatNumber": "",
            "extractedAddress": "",
            "courierCompany": "",
            "trackingNumber": "",
        }

    b64 = base64.b64encode(image_bytes).decode("utf-8")
    mime = content_type or "image/jpeg"
    data_url = f"data:{mime};base64,{b64}"

    prompt = (
        "You are a parcel shipping label OCR extractor.\n"
        "Read the parcel label in the image carefully and extract ONLY what is visible.\n"
        "Return ONLY a valid JSON object with these exact keys (use empty string \"\" if not visible):\n"
        '{\n'
        '  "extractedName": "",\n'
        '  "extractedPhone": "",\n'
        '  "extractedFlatNumber": "",\n'
        '  "extractedAddress": "",\n'
        '  "courierCompany": "",\n'
        '  "trackingNumber": ""\n'
        '}'
    )

    payload = {
        "model": OPENROUTER_MODEL,
        "temperature": 0,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            }
        ],
    }

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://sparcs.app",
        "X-Title": "SPARCS Parcel OCR",
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            json=payload,
            headers=headers,
        )
        resp.raise_for_status()
        data = resp.json()

    content = data["choices"][0]["message"]["content"]
    # Strip markdown code fences if the model wraps JSON in ```json ... ```
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip(), flags=re.IGNORECASE)
    parsed = json.loads(cleaned)

    return {
        "extractedName": str(parsed.get("extractedName", "") or "").strip(),
        "extractedPhone": str(parsed.get("extractedPhone", "") or "").strip(),
        "extractedFlatNumber": str(parsed.get("extractedFlatNumber", "") or "").strip(),
        "extractedAddress": str(parsed.get("extractedAddress", "") or "").strip(),
        "courierCompany": str(parsed.get("courierCompany", "") or "").strip(),
        "trackingNumber": str(parsed.get("trackingNumber", "") or "").strip(),
    }


def match_residents(extracted: dict[str, str], residents: list[User]) -> dict:
    if not residents:
        return {"matchType": "no_match", "matchedResidents": [], "confidence": 0.0}

    ext_phone = normalize_phone_digits(extracted.get("extractedPhone", ""))
    ext_flat = (extracted.get("extractedFlatNumber", "") or "").strip().lower()
    ext_name_tokens = [
        t for t in (extracted.get("extractedName", "") or "").lower().split() if len(t) >= 2
    ]
    ext_address = (extracted.get("extractedAddress", "") or "").lower()

    scored: list[tuple[User, float]] = []
    for res in residents:
        score = 0.0
        res_phone = normalize_phone_digits(res.phone)
        if ext_phone and res_phone and ext_phone == res_phone:
            score += 0.65

        res_flat = (res.flat_or_room_number or "").strip().lower()
        if res_flat and (ext_flat == res_flat or res_flat in ext_address):
            score += 0.45

        if ext_name_tokens:
            res_name = res.full_name.lower()
            hits = sum(1 for t in ext_name_tokens if t in res_name)
            if hits > 0:
                score += 0.35 * (hits / len(ext_name_tokens))

        if res.property_name and res.property_name.lower() in ext_address:
            score += 0.1

        final_score = min(1.0, score)
        if final_score >= 0.25:
            scored.append((res, final_score))

    scored.sort(key=lambda item: item[1], reverse=True)

    if not scored:
        return {"matchType": "no_match", "matchedResidents": [], "confidence": 0.0}

    strong = [item for item in scored if item[1] >= 0.55]
    if len(strong) == 1:
        return {
            "matchType": "exact",
            "matchedResidents": [serialize_resident_summary(strong[0][0])],
            "confidence": round(strong[0][1], 2),
        }
    if len(strong) > 1:
        return {
            "matchType": "multiple",
            "matchedResidents": [serialize_resident_summary(u) for u, _ in strong],
            "confidence": round(strong[0][1], 2),
        }

    return {
        "matchType": "low_confidence",
        "matchedResidents": [serialize_resident_summary(u) for u, _ in scored],
        "confidence": round(scored[0][1], 2),
    }
