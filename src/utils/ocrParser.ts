import { OcrMatchType, ResidentSummary } from '../types';

export interface ParsedLabelFields {
  extractedName: string;
  extractedPhone: string;
  extractedAddress: string;
  extractedFlatNumber: string;
  courierCompany: string;
  trackingNumber: string;
}

const KNOWN_COURIERS = [
  'BlueDart',
  'Blue Dart',
  'Amazon',
  'Delhivery',
  'DTDC',
  'Flipkart',
  'Ekart',
  'FedEx',
  'DHL',
  'Ecom Express',
  'Shadowfax',
  'India Post',
  'Xpressbees',
  'UPS',
];

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function parseParcelLabelText(rawText: string): ParsedLabelFields {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  // 1. Courier Company
  let courierCompany = '';
  for (const brand of KNOWN_COURIERS) {
    const regex = new RegExp(`\\b${brand.replace(/\s+/g, '\\s*')}\\b`, 'i');
    if (regex.test(rawText)) {
      courierCompany = brand;
      break;
    }
  }

  // 2. Tracking Number
  let trackingNumber = '';
  const trackingMatch =
    rawText.match(
      /(?:AWB|Tracking(?:\s*(?:No|Number|ID))?|Waybill|Order\s*ID|Ref(?:\s*No)?)[:\s#-]*([A-Z0-9-]{6,22})/i
    ) || rawText.match(/\b([A-Z]{2,4}[-_]?[0-9]{6,14})\b/);
  if (trackingMatch?.[1]) {
    trackingNumber = trackingMatch[1].trim();
  }

  // 3. Recipient Name
  let extractedName = '';
  const labeledName = rawText.match(
    /(?:Deliver\s*To|Recipient|Consignee|To|Name)\s*[:\-]\s*([A-Za-z][A-Za-z .]{1,40})/i
  );
  if (labeledName?.[1]) {
    extractedName = labeledName[1].trim();
  } else {
    for (const line of lines) {
      if (
        /^[A-Za-z][A-Za-z .]{2,35}$/.test(line) &&
        !KNOWN_COURIERS.some((c) => line.toLowerCase().includes(c.toLowerCase())) &&
        !/^(to|from|ship|deliver|address|phone|mobile|courier|invoice|tax)$/i.test(line)
      ) {
        extractedName = line;
        break;
      }
    }
  }

  // 6. Address
  const addressLines = lines.filter((line) => {
    const lower = line.toLowerCase();
    if (extractedName && line === extractedName) return false;
    if (courierCompany && lower === courierCompany.toLowerCase()) return false;
    if (trackingNumber && line.includes(trackingNumber)) return false;
    return (
      /(?:flat|room|apt|floor|block|tower|wing|street|road|rd|lane|ave|avenue|heights|residency|hostel|enclave|nagar|colony|sector|\b\d{6}\b)/i.test(
        line
      ) || (line.includes(',') && line.length > 8)
    );
  });
  const extractedAddress = addressLines.slice(0, 3).join(', ');

  return {
    extractedName,
    extractedPhone: '',
    extractedAddress,
    extractedFlatNumber: '',
    courierCompany: '',
    trackingNumber: '',
  };
}

export function matchResidentsAgainstExtracted(
  extracted: ParsedLabelFields,
  residents: ResidentSummary[]
): {
  matchType: OcrMatchType;
  matchedResidents: ResidentSummary[];
  confidence: number;
} {
  if (residents.length === 0) {
    return { matchType: 'no_match', matchedResidents: [], confidence: 0 };
  }

  const extName = extracted.extractedName.trim().toLowerCase();
  const extNameTokens = extName
    .split(/[\s.,]+/)
    .filter((t) => t.length >= 2);
  const extAddressLower = extracted.extractedAddress.toLowerCase();

  const scored = residents
    .map((resident) => {
      let score = 0;
      const resNameLower = resident.fullName.toLowerCase();

      if (extName && extName === resNameLower) {
        score += 0.65;
      } else if (extNameTokens.length > 0) {
        const hits = extNameTokens.filter((t) => resNameLower.includes(t)).length;
        if (hits > 0) {
          score += 0.55 * (hits / extNameTokens.length);
        }
      }

      const resFlat = resident.flatOrRoomNumber.trim().toLowerCase();
      if (resFlat && extAddressLower.includes(resFlat)) {
        score += 0.35;
      }

      if (
        resident.propertyName &&
        extAddressLower.includes(resident.propertyName.toLowerCase())
      ) {
        score += 0.1;
      }

      return { resident, score: Math.min(1, score) };
    })
    .filter((item) => item.score >= 0.2)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { matchType: 'no_match', matchedResidents: [], confidence: 0 };
  }

  return {
    matchType: 'exact',
    matchedResidents: [scored[0].resident],
    confidence: Number(scored[0].score.toFixed(2)),
  };
}
