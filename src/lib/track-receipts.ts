import {
  connectGoogleAccountForDrive,
  getCustomCloudFolderName,
  getDriveAccessToken,
  getDriveConnectedEmail,
  setDriveAccessTokenInMemory,
} from "@/lib/google-drive-vault";
import {
  findOrCreateDriveFolder,
  getXperterFolderCache,
  uploadBlobToDriveFolder,
  XPERTER_ROOT_FOLDER_NAME,
} from "@/lib/xperter-drive-organizer";
import {
  exportExpensesToCsv,
  importExpensesFromCsv,
  parseFlexibleDateToIso,
  roundCurrency,
  type ClaimFlag,
  type ClaimStatus,
  type TrackExpense,
  type TrackPaymentMethod,
} from "@/lib/track-tracker";

export interface ParsedReceiptDraft {
  draftId: string;
  file?: File | undefined;
  fileName: string;
  date: string;
  category: string;
  description: string;
  paymentMethod: TrackPaymentMethod;
  amount: number;
  from: string;
  to: string;
  claim: ClaimFlag;
  claimStatus: ClaimStatus;
  confidence: "high" | "needs-amount";
  extractionSource: "csv" | "text" | "pdf" | "ocr" | "filename";
}

export interface TrackDriveSyncStatus {
  connected: boolean;
  email: string | null;
}

const TRACK_LEDGER_DRIVE_FILE_ID_KEY = "xperter.track.drive.ledgerFileId";

const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  {
    category: "Travel",
    keywords: [
      "flight",
      "indigo",
      "air india",
      "vistara",
      "akasa",
      "spicejet",
      "irctc",
      "railway",
      "train",
      "redbus",
      "bus ticket",
      "boarding",
      "pnr",
      "hotel",
      "makemytrip",
      "goibibo",
      "booking.com",
      "oyo",
      "airbnb",
      "airport",
      "toll",
      "expressway",
    ],
  },
  {
    category: "Food & Dining",
    keywords: [
      "swiggy",
      "zomato",
      "restaurant",
      "cafe",
      "coffee",
      "starbucks",
      "kfc",
      "mcdonald",
      "domino",
      "pizza",
      "biryani",
      "dinner",
      "lunch",
      "breakfast",
      "dosa",
      "idli",
      "bakery",
      "icecream",
      "wow! china",
      "wow china",
      "bistro",
      "dhaba",
      "toing",
      "eats",
      "dining",
      "food",
    ],
  },
  {
    category: "Groceries",
    keywords: [
      "bigbasket",
      "blinkit",
      "zepto",
      "instamart",
      "dmart",
      "reliance fresh",
      "supermarket",
      "grocery",
      "groceries",
      "vegetables",
      "fruits",
      "milk",
      "paneer",
      "oil",
      "provision",
      "more retail",
      "spar",
    ],
  },
  {
    category: "Transport",
    keywords: [
      "uber",
      "ola",
      "rapido",
      "metro",
      "namma metro",
      "bmtc",
      "auto",
      "cab",
      "taxi",
      "petrol",
      "diesel",
      "fuel",
      "indian oil",
      "hpcl",
      "bpcl",
      "shell",
      "parking",
      "commute",
    ],
  },
  {
    category: "Utilities & Bills",
    keywords: [
      "electricity",
      "bescom",
      "tneb",
      "water bill",
      "gas bill",
      "piped gas",
      "broadband",
      "act fibernet",
      "airtel",
      "jio",
      "vodafone",
      "bsnl",
      "recharge",
      "postpaid",
      "prepaid",
      "wifi",
      "utility",
      "laundry",
      "detergent",
      "billdesk",
    ],
  },
  {
    category: "Shopping",
    keywords: [
      "amazon",
      "flipkart",
      "myntra",
      "ajio",
      "nykaa",
      "meesho",
      "decathlon",
      "croma",
      "reliance digital",
      "mall",
      "apparel",
      "footwear",
      "clothing",
      "electronics",
      "ikea",
    ],
  },
  {
    category: "Health",
    keywords: [
      "pharmacy",
      "apollo",
      "medplus",
      "1mg",
      "pharmeasy",
      "netmeds",
      "hospital",
      "clinic",
      "doctor",
      "diagnostic",
      "lab test",
      "medical",
      "medicine",
      "dental",
      "health",
    ],
  },
  {
    category: "Education",
    keywords: [
      "udemy",
      "coursera",
      "edx",
      "tuition",
      "university",
      "college",
      "school",
      "exam",
      "book",
      "stationery",
      "certification",
      "course",
    ],
  },
  {
    category: "Entertainment",
    keywords: [
      "bookmyshow",
      "pvr",
      "inox",
      "cinema",
      "movie",
      "concert",
      "ticketnew",
      "steam",
      "playstation",
      "xbox",
      "gaming",
      "event",
    ],
  },
  {
    category: "Subscriptions",
    keywords: [
      "netflix",
      "spotify",
      "youtube premium",
      "amazon prime",
      "hotstar",
      "jiohotstar",
      "icloud",
      "google one",
      "adobe",
      "openai",
      "chatgpt",
      "notion",
      "figma",
      "subscription",
      "renewal",
    ],
  },
  {
    category: "Rent / Housing",
    keywords: [
      "rent",
      "landlord",
      "lease",
      "maintenance",
      "society",
      "brokerage",
      "hostel",
      "pg rent",
      "housing",
      "nobroker",
    ],
  },
];

const PAYMENT_KEYWORDS: Array<{ method: TrackPaymentMethod; keywords: string[] }> = [
  {
    method: "UPI",
    keywords: ["upi", "gpay", "google pay", "phonepe", "paytm", "bhim", "vpa", "@ok", "@ybl", "@ibl"],
  },
  {
    method: "Credit Card",
    keywords: ["credit card", "visa credit", "mastercard", "amex", "rupay credit", "cc ending"],
  },
  {
    method: "Debit Card",
    keywords: ["debit card", "atm card", "visa debit", "maestro", "dc ending"],
  },
  {
    method: "Net Banking",
    keywords: ["net banking", "netbanking", "neft", "imps", "rtgs", "bank transfer"],
  },
  {
    method: "Cash",
    keywords: ["cash", "paid by cash", "cash memo"],
  },
];

function matchAvailableCategory(candidate: string, categoryNames: string[]): string {
  const exact = categoryNames.find((c) => c.toLowerCase() === candidate.toLowerCase());
  if (exact) return exact;
  return categoryNames.find((c) => c.toLowerCase() === "other") ?? categoryNames[0] ?? "Other";
}

export function classifyReceiptCategory(text: string, categoryNames: string[]): string {
  const lower = text.toLowerCase();
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return matchAvailableCategory(rule.category, categoryNames);
    }
  }
  return matchAvailableCategory("Other", categoryNames);
}

export function detectPaymentMethod(text: string): TrackPaymentMethod {
  const lower = text.toLowerCase();
  for (const rule of PAYMENT_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.method;
    }
  }
  return "UPI";
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  if (Math.abs(parsed) > 10_000_000) return null;
  return roundCurrency(parsed);
}

export function extractAmountFromText(text: string): number | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Highest priority: explicit total/payable lines in reverse scan (bottom totals)
  const totalRegex =
    /(?:grand\s*total|net\s*payable|amount\s*paid|total\s*payable|total\s*amount|bill\s*amount|total|paid|amount)\s*[:=\-]?\s*(?:₹|rs\.?|inr|\$|€|£)?\s*(-?\d[\d,]*(?:\.\d{1,2})?)/i;

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (/sub\s*total|subtotal/i.test(line) && i < lines.length - 1) continue;
    const m = line.match(totalRegex);
    if (m?.[1]) {
      const n = parseNumericToken(m[1]);
      if (n !== null) return n;
    }
  }

  // 2. Explicit currency symbol expressions (e.g. ₹450.50, INR 1299, Rs. 320)
  const currencyMatches = Array.from(
    text.matchAll(/(?:₹|rs\.?|inr|\$|€|£)\s*(-?\d[\d,]*(?:\.\d{1,2})?)/gi),
  );
  if (currencyMatches.length > 0) {
    const last = currencyMatches[currencyMatches.length - 1];
    if (last?.[1]) {
      const n = parseNumericToken(last[1]);
      if (n !== null) return n;
    }
  }

  // 3. Filename-style tokens (e.g., Swiggy_450.jpg or Receipt-1299.50.pdf)
  const numericCandidates = Array.from(text.matchAll(/(?:^|[_\-\s])(\d{2,6}(?:\.\d{1,2})?)(?=[_\-.\s]|$)/g))
    .map((m) => parseNumericToken(m[1] ?? ""))
    .filter((n): n is number => n !== null && n > 0 && !(n >= 1900 && n <= 2100));

  if (numericCandidates.length > 0) {
    return numericCandidates[numericCandidates.length - 1]!;
  }

  return null;
}

export function extractDateFromText(text: string, fallbackIso: string): string {
  const candidates = text.match(
    /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}[-\s][A-Za-z]{3,9}[-\s,]*\d{2,4})\b/g,
  );
  if (candidates) {
    for (const c of candidates) {
      const parsed = parseFlexibleDateToIso(c.replace(",", ""));
      if (parsed) return parsed;
    }
  }
  return fallbackIso;
}

export function extractTravelRoute(text: string): { from: string; to: string } {
  const explicitFrom = text.match(/(?:^|\n)\s*from\s*[:\-]\s*([^\n,;]+)/i)?.[1]?.trim() ?? "";
  const explicitTo = text.match(/(?:^|\n)\s*to\s*[:\-]\s*([^\n,;]+)/i)?.[1]?.trim() ?? "";
  if (explicitFrom || explicitTo) {
    return {
      from: explicitFrom.slice(0, 60),
      to: explicitTo.slice(0, 60),
    };
  }

  const inlineRoute = text.match(
    /\b([A-Za-z0-9][A-Za-z0-9\s]{1,28}?)\s+(?:to|->|→)\s+([A-Za-z0-9][A-Za-z0-9\s]{1,28}?)(?=\s*(?:on|for|₹|rs\.?|inr|\$|\d{2,}|\n|$))/i,
  );
  if (inlineRoute?.[1] && inlineRoute?.[2]) {
    return {
      from: inlineRoute[1].replace(/[_-]+/g, " ").trim().slice(0, 60),
      to: inlineRoute[2].replace(/[_-]+/g, " ").trim().slice(0, 60),
    };
  }

  return { from: "", to: "" };
}

function cleanMerchantDescription(rawText: string, fileName: string): string {
  const baseFile = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_\-]+/g, " ")
    .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length >= 3 &&
        !/^(tax invoice|invoice|receipt|bill|gstin|date|time|total|sub\s*total|amount|order\s*id|#|\d+$)/i.test(
          l,
        ),
    );

  const merchantLine = lines.find((l) => /[a-zA-Z]{2,}/.test(l));
  if (merchantLine) {
    return merchantLine.slice(0, 90);
  }
  return (baseFile || "Receipt Expense").slice(0, 90);
}

/** Extracts text inside PDF literal parentheses `(hello)` or FlateDecode streams cleanly in JS. */
async function extractTextFromPdfBytes(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const collected: string[] = [];

  const collectPdfLiterals = (chunk: string) => {
    const matches = chunk.match(/\(([^()\\]{2,120}(?:\\.[^()\\]*)*)\)\s*(?:Tj|TJ|')/g);
    if (!matches) return;
    for (const m of matches) {
      const inner = m
        .replace(/^\(/, "")
        .replace(/\)\s*(?:Tj|TJ|')$/, "")
        .replace(/\\([()\\])/g, "$1")
        .replace(/\\n/g, " ")
        .trim();
      if (/[a-zA-Z0-9₹$]/.test(inner)) {
        collected.push(inner);
      }
    }
  };

  collectPdfLiterals(latin1);

  // Attempt stream inflation for FlateDecode PDF streams when DecompressionStream exists
  if (collected.length < 3 && typeof DecompressionStream !== "undefined") {
    let searchIdx = 0;
    let streamsChecked = 0;
    while (streamsChecked < 16) {
      const streamStart = latin1.indexOf("stream", searchIdx);
      if (streamStart === -1) break;
      const afterToken = latin1[streamStart + 6] === "\r" && latin1[streamStart + 7] === "\n"
        ? streamStart + 8
        : latin1[streamStart + 6] === "\n"
          ? streamStart + 7
          : streamStart + 6;
      const streamEnd = latin1.indexOf("endstream", afterToken);
      if (streamEnd === -1) break;
      searchIdx = streamEnd + 9;
      streamsChecked++;

      const slice = bytes.slice(afterToken, streamEnd);
      if (slice.length < 8 || slice.length > 512_000) continue;
      try {
        const ds = new DecompressionStream("deflate");
        const inflated = await new Response(new Blob([slice]).stream().pipeThrough(ds)).arrayBuffer();
        const decoded = new TextDecoder("latin1").decode(new Uint8Array(inflated));
        collectPdfLiterals(decoded);
      } catch {
        // Non-deflate or image stream; skip cleanly
      }
    }
  }

  return collected.join("\n");
}

async function detectImageTextWithBrowserOcr(file: File): Promise<string> {
  if (
    typeof window === "undefined" ||
    typeof createImageBitmap !== "function" ||
    !("TextDetector" in window)
  ) {
    return "";
  }
  try {
    const Detector = (window as unknown as { TextDetector: new () => { detect: (img: ImageBitmap) => Promise<Array<{ rawValue?: string }>> } }).TextDetector;
    const bitmap = await createImageBitmap(file);
    try {
      const blocks = await new Detector().detect(bitmap);
      return blocks
        .map((b) => b.rawValue?.trim() ?? "")
        .filter(Boolean)
        .join("\n");
    } finally {
      bitmap.close?.();
    }
  } catch {
    return "";
  }
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file as text"));
    reader.readAsText(file);
  });
}

async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(reader.result instanceof ArrayBuffer ? reader.result : new ArrayBuffer(0));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file bytes"));
    reader.readAsArrayBuffer(file);
  });
}

export async function extractTextFromReceiptFile(file: File): Promise<{
  text: string;
  source: "csv" | "text" | "pdf" | "ocr" | "filename";
}> {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || "").toLowerCase();

  if (lowerName.endsWith(".csv") || mime === "text/csv") {
    const text = await readFileAsText(file);
    return { text, source: "csv" };
  }

  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    /\.(txt|json|tsv|html|htm|eml|md|log)$/i.test(lowerName)
  ) {
    const raw = await readFileAsText(file);
    const cleaned =
      lowerName.endsWith(".html") || lowerName.endsWith(".htm")
        ? raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
        : raw;
    return { text: cleaned, source: "text" };
  }

  if (mime === "application/pdf" || lowerName.endsWith(".pdf")) {
    try {
      const buf = await readFileAsArrayBuffer(file);
      const pdfText = await extractTextFromPdfBytes(buf);
      if (pdfText.trim()) {
        return { text: pdfText, source: "pdf" };
      }
    } catch {
      // Fallback to filename cues
    }
    return { text: file.name, source: "filename" };
  }

  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif|heic|avif)$/i.test(lowerName)) {
    const ocrText = await detectImageTextWithBrowserOcr(file);
    if (ocrText.trim()) {
      return { text: ocrText, source: "ocr" };
    }
  }

  return { text: file.name, source: "filename" };
}

export function parseReceiptTextToDrafts(
  rawText: string,
  fileName: string,
  fallbackIso: string,
  categoryNames: string[],
  source: ParsedReceiptDraft["extractionSource"] = "text",
  file?: File,
): ParsedReceiptDraft[] {
  const lowerName = fileName.toLowerCase();

  // 1. If CSV / spreadsheet export, parse multi-row ledger lines via CSV engine
  if (source === "csv" || lowerName.endsWith(".csv")) {
    const csvResult = importExpensesFromCsv(rawText, categoryNames, []);
    if (csvResult.imported.length > 0) {
      return csvResult.imported.map((item, idx) => ({
        draftId: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file: idx === 0 ? file : undefined,
        fileName,
        date: item.date,
        category: item.category,
        description: item.description || cleanMerchantDescription("", fileName),
        paymentMethod: detectPaymentMethod(String(item.paymentMethod || "")),
        amount: item.amount,
        from: item.from,
        to: item.to,
        claim: item.claim,
        claimStatus: item.claimStatus,
        confidence: item.amount !== 0 ? "high" : "needs-amount",
        extractionSource: "csv",
      }));
    }
  }

  // 2. Single receipt extraction (combining body text + filename hints)
  const combinedSignal = `${rawText}\n${fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")}`;
  const date = extractDateFromText(combinedSignal, fallbackIso);
  const category = classifyReceiptCategory(combinedSignal, categoryNames);
  const paymentMethod = detectPaymentMethod(combinedSignal);
  const amount = extractAmountFromText(combinedSignal) ?? 0;
  const description = cleanMerchantDescription(rawText, fileName);
  const route =
    category.toLowerCase() === "travel" ? extractTravelRoute(combinedSignal) : { from: "", to: "" };

  return [
    {
      draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      fileName,
      date,
      category,
      description,
      paymentMethod,
      amount,
      from: route.from,
      to: route.to,
      claim: "No",
      claimStatus: "",
      confidence: amount !== 0 ? "high" : "needs-amount",
      extractionSource: source,
    },
  ];
}

export async function parseReceiptFiles(
  files: File[],
  fallbackIso: string,
  categoryNames: string[],
): Promise<ParsedReceiptDraft[]> {
  const allDrafts: ParsedReceiptDraft[] = [];
  for (const file of files) {
    const fileFallbackIso =
      Number.isFinite(file.lastModified) && file.lastModified > 0
        ? new Date(file.lastModified).toISOString().slice(0, 10)
        : fallbackIso;
    const safeFallback = parseFlexibleDateToIso(fileFallbackIso) || fallbackIso;
    const { text, source } = await extractTextFromReceiptFile(file);
    const parsed = parseReceiptTextToDrafts(
      text,
      file.name,
      safeFallback,
      categoryNames,
      source,
      file,
    );
    allDrafts.push(...parsed);
  }
  return allDrafts;
}

export function getTrackDriveStatus(): TrackDriveSyncStatus {
  const token = getDriveAccessToken();
  return {
    connected: Boolean(token),
    email: getDriveConnectedEmail(),
  };
}

export async function connectTrackGoogleDrive(): Promise<{ email: string }> {
  const emailHint = getDriveConnectedEmail() || "default";
  const rootName = getCustomCloudFolderName(emailHint, XPERTER_ROOT_FOLDER_NAME);
  const res = await connectGoogleAccountForDrive(emailHint, rootName);
  return { email: res.email || getDriveConnectedEmail() || "" };
}

async function ensureTrackDriveFolder(
  subFolderName: string,
  accessToken: string,
): Promise<{ folderId: string; rootName: string }> {
  const email = getDriveConnectedEmail() || "default";
  const rootName = getCustomCloudFolderName(email, XPERTER_ROOT_FOLDER_NAME);
  const cached = getXperterFolderCache(email);
  let rootId = cached?.rootFolderId;

  if (!rootId) {
    const rootFolder = await findOrCreateDriveFolder({
      name: rootName,
      accessToken,
    });
    rootId = rootFolder.id;
  }

  const child = await findOrCreateDriveFolder({
    name: subFolderName,
    parentId: rootId,
    accessToken,
  });

  return { folderId: child.id, rootName };
}

export async function uploadReceiptFileToTrackDrive(params: {
  file: File;
  dateIso: string;
  category: string;
  description?: string;
}): Promise<{ driveFileId: string; fileName: string; webViewLink?: string; folderPath: string } | null> {
  const token = getDriveAccessToken();
  if (!token) return null;

  try {
    const { folderId: receiptsRootId, rootName } = await ensureTrackDriveFolder(
      "Track_Receipts",
      token,
    );
    const monthFolder = params.dateIso.slice(0, 7) || "Unsorted";
    const monthDir = await findOrCreateDriveFolder({
      name: monthFolder,
      parentId: receiptsRootId,
      accessToken: token,
    });

    const uploaded = await uploadBlobToDriveFolder({
      file: params.file,
      parentId: monthDir.id,
      description: `Xperter Track Receipt (${params.category})${params.description ? ` — ${params.description}` : ""}`,
      accessToken: token,
    });

    return {
      driveFileId: uploaded.id,
      fileName: uploaded.name,
      ...(uploaded.webViewLink ? { webViewLink: uploaded.webViewLink } : {}),
      folderPath: `${rootName}/Track_Receipts/${monthFolder}`,
    };
  } catch (err) {
    if (err instanceof Error && /expired|authorization|401|403/i.test(err.message)) {
      setDriveAccessTokenInMemory(null);
    }
    throw err;
  }
}

export async function syncExpensesLedgerToTrackDrive(
  expenses: TrackExpense[],
): Promise<{ driveFileId: string; folderPath: string } | null> {
  const token = getDriveAccessToken();
  if (!token) return null;

  const csvText = exportExpensesToCsv(expenses);
  const csvFile = new File([csvText], "xperter-track-expenses.csv", {
    type: "text/csv;charset=utf-8",
  });

  try {
    const email = getDriveConnectedEmail() || "default";
    const existingLedgerId =
      typeof window !== "undefined"
        ? window.localStorage.getItem(`${TRACK_LEDGER_DRIVE_FILE_ID_KEY}:${email}`)
        : null;

    if (existingLedgerId) {
      const patchRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingLedgerId}?uploadType=media&fields=id,name`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "text/csv;charset=utf-8",
          },
          body: csvText,
        },
      );

      if (patchRes.ok) {
        const rootName = getCustomCloudFolderName(email, XPERTER_ROOT_FOLDER_NAME);
        return {
          driveFileId: existingLedgerId,
          folderPath: `${rootName}/Track_Expenses`,
        };
      }

      if (patchRes.status === 401 || patchRes.status === 403) {
        setDriveAccessTokenInMemory(null);
        throw new Error("Google Drive authorization expired. Please reconnect your account.");
      }
    }

    const { folderId, rootName } = await ensureTrackDriveFolder("Track_Expenses", token);
    const uploaded = await uploadBlobToDriveFolder({
      file: csvFile,
      parentId: folderId,
      description: "Xperter Track Auto-Synced Expenses Ledger",
      accessToken: token,
    });

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(`${TRACK_LEDGER_DRIVE_FILE_ID_KEY}:${email}`, uploaded.id);
      } catch {}
    }

    return {
      driveFileId: uploaded.id,
      folderPath: `${rootName}/Track_Expenses`,
    };
  } catch (err) {
    if (err instanceof Error && /expired|authorization|401|403/i.test(err.message)) {
      setDriveAccessTokenInMemory(null);
    }
    throw err;
  }
}
