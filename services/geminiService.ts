
import { GoogleGenAI } from "@google/genai";
import { Type } from "@google/genai";
import { PropertyDetails, LandlordProperty } from "../types";
import { apiService } from "./apiService";

function getGeminiApiKey(): string {
  const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY (or API_KEY) is not set");
  }
  return key;
}

function getAi(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: getGeminiApiKey() });
}

const MAX_FILES = 4;
const MAX_BYTES_PER_FILE = 4 * 1024 * 1024;

export type AddressVerification = {
  is_real_residential: boolean;
  match_with_documents: boolean;
  details: string;
};

export type AiUnderwritingResult = {
  score: number;
  verdict: string;
  reasoning: string;
  flags: string[];
  address_verification: AddressVerification;
};

function redactFormDataForPrompt(formData: unknown): unknown {
  if (formData === null || formData === undefined) return formData;
  try {
    const raw = JSON.stringify(formData);
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (Array.isArray(parsed.files)) {
      parsed.files = parsed.files.map((f: Record<string, unknown>) => {
        if (!f || typeof f !== "object") return f;
        const { data, ...rest } = f;
        return {
          ...rest,
          data: data ? "[REDACTED: binary omitted; attached separately for model]" : undefined,
        };
      });
    }
    return parsed;
  } catch {
    return { _note: "Could not serialize formData for prompt" };
  }
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = /^data:([^;]+);base64,(.+)$/is.exec(dataUrl.trim());
  if (!m) return null;
  return { mimeType: m[1].trim(), base64: m[2].replace(/\s/g, "") };
}

function extractInlineFiles(formData: unknown): { mimeType: string; data: string }[] {
  if (!formData || typeof formData !== "object") return [];
  const fd = formData as { files?: Array<{ data?: string; type?: string; name?: string }> };
  const files = fd.files;
  if (!Array.isArray(files)) return [];

  const out: { mimeType: string; data: string }[] = [];
  let totalBytes = 0;

  for (const file of files) {
    if (out.length >= MAX_FILES) break;
    const raw = file?.data;
    if (!raw || typeof raw !== "string") continue;

    let mimeType = "application/octet-stream";
    let b64 = "";

    const parsed = parseDataUrl(raw);
    if (parsed) {
      mimeType = parsed.mimeType || file.type || mimeType;
      b64 = parsed.base64;
    } else {
      b64 = raw.replace(/\s/g, "");
      if (file.type && file.type.includes("/")) mimeType = file.type;
    }

    if (!b64) continue;

    const approxBytes = Math.floor((b64.length * 3) / 4);
    if (approxBytes > MAX_BYTES_PER_FILE) {
      console.warn(`[evaluateApplication] Skipping oversized file (${approxBytes}b): ${file.name || "unnamed"}`);
      continue;
    }
    if (totalBytes + approxBytes > MAX_BYTES_PER_FILE * MAX_FILES) break;

    totalBytes += approxBytes;
    out.push({ mimeType, data: b64 });
  }

  return out;
}

function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    const inner = fenced[1].trim();
    if (inner.startsWith("{") && inner.endsWith("}")) return inner;
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  throw new Error("Gemini did not return valid JSON");
}

/**
 * AI underwriting: multimodal Gemini analysis of form JSON + uploaded PDFs/images (base64).
 * Uses structured JSON output. Throws on missing API key or unrecoverable API errors (caller should catch).
 */
export async function evaluateApplication(
  formData: unknown,
  documents: unknown
): Promise<AiUnderwritingResult> {
  const ai = getAi();

  const formSummary = JSON.stringify(redactFormDataForPrompt(formData), null, 2);
  const docMeta = JSON.stringify(documents ?? [], null, 2);
  const inlineParts = extractInlineFiles(formData);

  const rubric = `You are a rental underwriting analyst. Analyze the applicant form summary and any attached credit/background report PDFs or images.

ADDRESS (required): Fill address_verification using grounded web/search context. Compare the applicant's physical address from the form to addresses appearing in uploaded reports (e.g. background PDFs such as Angelett Macklin). Set is_real_residential to true only if the location is plausibly a valid residential property; set false for commercial office, PO Box, mail-only, or if you cannot verify a real residential street address. Set match_with_documents to true only if the grounded address aligns with the address text visible in the uploaded documents.

RULES:
1) Resident / credit score: If the report shows a resident score or credit score below 550, you MUST set verdict to exactly "High Risk" (in addition to other observations).
2) Financials: Flag active collections (e.g. specific creditors like GEICO with dollar amounts), and any "Charged Off" or severely delinquent accounts. Mention them in flags[].
3) Discrepancy: Compare stated income and employer from the form to employers/income in the report. Add flags like "Income_discrepancy" or "Employer_mismatch" when justified.
4) Fraud / identity alerts: If the report text mentions alerts such as "Suspicious Address" or "Multiple Phone Numbers" (e.g. page 2 style alerts), add descriptive flags.
5) Produce an overall risk score 0-100 (100 = lowest risk). Be conservative when collections, charge-offs, or fraud alerts exist.

Return ONLY valid JSON with this exact shape:
{
  "score": number,
  "verdict": string,
  "reasoning": string,
  "flags": string[],
  "address_verification": {
    "is_real_residential": boolean,
    "match_with_documents": boolean,
    "details": string
  }
}
flags must be short snake_case or human-readable strings.`;

  const textBlock = `${rubric}

--- Applicant form (JSON, file payloads redacted) ---
${formSummary}

--- documents[] metadata from application (name/type/status) ---
${docMeta}

--- Attached files ---
${inlineParts.length} file(s) supplied as binary parts below for visual/PDF reading.`;

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [{ text: textBlock }];
  for (const f of inlineParts) {
    parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
  }

  const systemInstruction =
    "You are a Fraud Detection Underwriter. Use your built-in Google Search/Maps tools to verify the physical address provided in the application form. " +
    "Determine if the address is a valid residential property, a commercial office, or a PO Box. " +
    "Compare this grounded real-world data against the address text found in the uploaded background report (e.g., the Angelett Macklin PDF).";

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction,
      tools: [{ googleSearch: {} }],
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Gemini returned empty response for underwriting");
  }

  const parsed = JSON.parse(extractJsonObject(text)) as Partial<AiUnderwritingResult>;
  let score = Number(parsed.score);
  if (!Number.isFinite(score)) score = 50;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const verdict = typeof parsed.verdict === "string" && parsed.verdict.trim() ? parsed.verdict.trim() : "Pending Review";
  const reasoning = typeof parsed.reasoning === "string" ? parsed.reasoning : "";
  const flags = Array.isArray(parsed.flags) ? parsed.flags.map((x) => String(x)) : [];

  const rawAv = parsed.address_verification;
  const address_verification: AddressVerification =
    rawAv && typeof rawAv === "object"
      ? {
          is_real_residential: Boolean((rawAv as AddressVerification).is_real_residential),
          match_with_documents: Boolean((rawAv as AddressVerification).match_with_documents),
          details: typeof (rawAv as AddressVerification).details === "string" ? (rawAv as AddressVerification).details : "",
        }
      : {
          is_real_residential: false,
          match_with_documents: false,
          details: "Address verification missing from model output.",
        };

  return { score, verdict, reasoning, flags, address_verification };
}

// Legacy local registry (removed): listings were duplicated here and hid MySQL as source of truth.

function mapLandlordToDetails(p: LandlordProperty): PropertyDetails {
  return {
    address: p.address,
    monthlyRent: p.monthlyRent,
    leaseDuration: p.leaseDuration,
    moveInDate: p.moveInDate,
    amenities: p.amenities,
    landlordGreeting: p.landlordGreeting,
    propertyImage: p.propertyImage,
    listingStyle: p.listingStyle,
    mapLocation: p.mapLocation || p.address,
    units: p.units,
  };
}

/**
 * Fetches property details by code from the API (MySQL). Optional Gemini fallback for demos.
 */
export async function fetchPropertyByCode(code: string): Promise<PropertyDetails> {
  const normalizedCode = code.toUpperCase().trim();

  const backendProp = await apiService.getPropertyByCode(normalizedCode);
  if (backendProp) {
    return mapLandlordToDetails(backendProp);
  }

  const ai = getAi();

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `You are an API that retrieves real estate listings. The user is searching for property code: "${normalizedCode}".
               
               INSTRUCTIONS:
               1. If the code looks like a standard format (e.g., NYC-101, LA-LOFT, CHI-GOLD), return a specific, highly detailed premium US property associated with that "record".
               2. Do NOT make it random every time for the same code. Treat the code as a database key.
               3. Include a full specific address, realistic high rent (2500+), amenities, and a professional greeting.
               4. 'propertyImage' should be a descriptive keyword for Unsplash (e.g. "luxury-apartment-interior").
               5. 'mapLocation' should be the exact address string to be used for a Google Maps search.
               6. 'listingStyle' should be a style identifier (e.g., 'luxury', 'modern', 'industrial').
               
               Return only JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          address: { type: Type.STRING },
          monthlyRent: { type: Type.STRING },
          leaseDuration: { type: Type.STRING },
          moveInDate: { type: Type.STRING },
          amenities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          landlordGreeting: { type: Type.STRING },
          propertyImage: { type: Type.STRING },
          listingStyle: { type: Type.STRING },
          mapLocation: { type: Type.STRING },
        },
        required: [
          "address",
          "monthlyRent",
          "leaseDuration",
          "moveInDate",
          "amenities",
          "landlordGreeting",
          "propertyImage",
          "listingStyle",
          "mapLocation",
        ],
        propertyOrdering: [
          "address",
          "monthlyRent",
          "leaseDuration",
          "moveInDate",
          "amenities",
          "landlordGreeting",
          "propertyImage",
          "listingStyle",
          "mapLocation",
        ],
      },
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Failed to retrieve property details from AI");
  }
  return JSON.parse(text);
}
