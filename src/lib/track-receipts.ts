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
  inferIndianReceipt,
  classifyIndianReceiptCategory,
  detectIndianPaymentMethod,
  extractIndianAmountWithModel,
  extractIndianTravelRoute,
} from "@/lib/indian-receipt-model";
import {
  exportExpensesToCsv,
  importExpensesFromCsv,
  parseFlexibleDateToIso,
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
  confidence: "high" | "medium" | "needs-amount";
  extractionSource: "csv" | "text" | "pdf" | "ocr" | "filename";
  matchedLabel?: string | undefined;
}

export interface TrackDriveSyncStatus {
  connected: boolean;
  email: string | null;
}

const TRACK_LEDGER_DRIVE_FILE_ID_KEY = "xperter.track.drive.ledgerFileId";

// Exported wrappers backed by the trained Indian receipt micro-model
export function classifyReceiptCategory(text: string, categoryNames: string[]): string {
  return classifyIndianReceiptCategory(text, categoryNames);
}

export function detectPaymentMethod(text: string): TrackPaymentMethod {
  return detectIndianPaymentMethod(text);
}

export function extractAmountFromText(text: string): number | null {
  return extractIndianAmountWithModel(text).amount;
}

export function extractTravelRoute(text: string): { from: string; to: string } {
  return extractIndianTravelRoute(text);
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

// ----------------------------------------------------------------------------
// Pure-JS PDF Text & TJ Array Extractor (Fallback + Non-DOM Environments)
// ----------------------------------------------------------------------------

function decodePdfLiteralChunk(raw: string): string {
  return raw
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .trim();
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length < 4) return "";
  // Detect UTF-16BE sequences like 004700720061006E0064 or FEFF...
  if (clean.startsWith("FEFF") || clean.startsWith("feff") || (clean.length % 4 === 0 && clean.startsWith("00"))) {
    const start = clean.toUpperCase().startsWith("FEFF") ? 4 : 0;
    let out = "";
    for (let i = start; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (code >= 32 && code <= 0x20b9) {
        out += String.fromCharCode(code);
      }
    }
    if (out.trim()) return out.trim();
  }
  let ascii = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 126) ascii += String.fromCharCode(code);
  }
  return ascii.trim();
}

function collectPdfTextOperators(chunk: string, collected: string[]): void {
  // 1. Single literals: (Total ₹450) Tj / ' / "
  const singleRegex = /\(([^()\\]{1,180}(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
  for (const m of chunk.matchAll(singleRegex)) {
    const text = decodePdfLiteralChunk(m[1] ?? "");
    if (/[a-zA-Z0-9₹$]/.test(text)) {
      collected.push(text);
    }
  }

  // 2. TJ positioning arrays: [ (Grand) -120 (Total) -240 (1,248.00) ] TJ
  const arrayRegex = /\[([^\]]{2,900})\]\s*TJ/g;
  for (const m of chunk.matchAll(arrayRegex)) {
    const inner = m[1] ?? "";
    const parts: string[] = [];
    const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F]{4,})>/g;
    for (const p of inner.matchAll(partRegex)) {
      if (p[1] !== undefined) {
        parts.push(decodePdfLiteralChunk(p[1]));
      } else if (p[2] !== undefined) {
        parts.push(decodePdfHexString(p[2]));
      }
    }
    const joined = parts.join(" ").replace(/\s+/g, " ").trim();
    if (joined && /[a-zA-Z0-9₹$]/.test(joined)) {
      collected.push(joined);
    }
  }

  // 3. Hex strings: <0054006F...> Tj
  const hexTjRegex = /<([0-9a-fA-F]{6,})>\s*Tj/g;
  for (const m of chunk.matchAll(hexTjRegex)) {
    const decoded = decodePdfHexString(m[1] ?? "");
    if (decoded && /[a-zA-Z0-9₹$]/.test(decoded)) {
      collected.push(decoded);
    }
  }
}

async function extractTextFromPdfBytesFallback(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const collected: string[] = [];

  collectPdfTextOperators(latin1, collected);

  if (collected.length < 3 && typeof DecompressionStream !== "undefined") {
    let searchIdx = 0;
    let streamsChecked = 0;
    while (streamsChecked < 20) {
      const streamStart = latin1.indexOf("stream", searchIdx);
      if (streamStart === -1) break;
      const afterToken =
        latin1[streamStart + 6] === "\r" && latin1[streamStart + 7] === "\n"
          ? streamStart + 8
          : latin1[streamStart + 6] === "\n"
            ? streamStart + 7
            : streamStart + 6;
      const streamEnd = latin1.indexOf("endstream", afterToken);
      if (streamEnd === -1) break;
      searchIdx = streamEnd + 9;
      streamsChecked++;

      const slice = bytes.slice(afterToken, streamEnd);
      if (slice.length < 8 || slice.length > 768_000) continue;
      for (const fmt of ["deflate", "deflate-raw"] as const) {
        try {
          const ds = new DecompressionStream(fmt);
          const inflated = await new Response(new Blob([slice]).stream().pipeThrough(ds)).arrayBuffer();
          const decoded = new TextDecoder("latin1").decode(new Uint8Array(inflated));
          collectPdfTextOperators(decoded, collected);
          break;
        } catch {
          // Try alternate stream format or skip non-text stream
        }
      }
    }
  }

  return collected.join("\n");
}

// ----------------------------------------------------------------------------
// Browser Canvas Preprocessing + Tesseract.js OCR + Pdf.js Spatial Extractor
// ----------------------------------------------------------------------------

type TesseractWorkerInstance = {
  recognize: (image: HTMLCanvasElement | Blob | File) => Promise<{ data?: { text?: string } }>;
  setParameters: (params: Record<string, string>) => Promise<unknown>;
};

let cachedOcrWorkerPromise: Promise<TesseractWorkerInstance> | null = null;
let pdfWorkerConfigured = false;

async function getCachedOcrWorker(): Promise<TesseractWorkerInstance | null> {
  if (typeof window === "undefined") return null;
  if (!cachedOcrWorkerPromise) {
    cachedOcrWorkerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {});
      await worker.setParameters({
        preserve_interword_spaces: "1",
      });
      return worker as unknown as TesseractWorkerInstance;
    })().catch((err) => {
      cachedOcrWorkerPromise = null;
      throw err;
    });
  }
  return cachedOcrWorkerPromise;
}

/**
 * Prepares an image/receipt frame for high-accuracy OCR:
 * - Upscales small screenshots (< 1400px) so ₹ symbols & decimals resolve cleanly
 * - Detects dark-mode UI receipts and inverts them to dark ink on light background
 * - Applies grayscale + adaptive contrast boost
 */
function preprocessReceiptCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || sourceCanvas.width === 0 || sourceCanvas.height === 0) {
    return sourceCanvas;
  }

  try {
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const data = imgData.data;
    const totalPixels = data.length / 4;
    const stride = Math.max(1, Math.floor(totalPixels / 2500));

    let lumSum = 0;
    let sampled = 0;
    for (let p = 0; p < totalPixels; p += stride) {
      const idx = p * 4;
      const lum = 0.299 * data[idx]! + 0.587 * data[idx + 1]! + 0.114 * data[idx + 2]!;
      lumSum += lum;
      sampled++;
    }
    const avgLum = sampled > 0 ? lumSum / sampled : 200;
    const invertDarkMode = avgLum < 118;
    const contrast = 1.45;

    for (let i = 0; i < data.length; i += 4) {
      let gray = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
      if (invertDarkMode) {
        gray = 255 - gray;
      }
      gray = Math.max(0, Math.min(255, (gray - 128) * contrast + 128));
      data[i] = gray;
      data[i + 1] = gray;
      data[i + 2] = gray;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Tainted/unsupported canvas pixel manipulation; proceed with raw canvas
  }

  return sourceCanvas;
}

async function imageFileToCanvas(file: File): Promise<HTMLCanvasElement | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;

  // Bail out immediately when Canvas 2D context is unavailable (e.g. JSDOM tests)
  const probe = document.createElement("canvas");
  try {
    if (!probe.getContext("2d", { willReadFrequently: true })) {
      return null;
    }
  } catch {
    return null;
  }

  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource | null = null;
  let cleanup: (() => void) | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close?.();
    } catch {
      drawSource = null;
    }
  }

  if (!drawSource && typeof Image !== "undefined" && typeof URL?.createObjectURL === "function") {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        const timer = window.setTimeout(() => reject(new Error("Image decode timeout")), 2500);
        el.onload = () => {
          window.clearTimeout(timer);
          resolve(el);
        };
        el.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error("Image decode failed"));
        };
        el.src = url;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
      cleanup = () => URL.revokeObjectURL(url);
    } catch {
      URL.revokeObjectURL(url);
      drawSource = null;
    }
  }

  if (!drawSource || width === 0 || height === 0) return null;

  try {
    const scale = width < 1400 ? Math.min(2.4, 1400 / width) : width > 2200 ? 2200 / width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(drawSource, 0, 0, canvas.width, canvas.height);
    return preprocessReceiptCanvas(canvas);
  } finally {
    cleanup?.();
  }
}

async function detectImageTextWithNativeDetector(file: File): Promise<string> {
  if (
    typeof window === "undefined" ||
    typeof createImageBitmap !== "function" ||
    !("TextDetector" in window)
  ) {
    return "";
  }
  try {
    const Detector = (
      window as unknown as {
        TextDetector: new () => { detect: (img: ImageBitmap) => Promise<Array<{ rawValue?: string }>> };
      }
    ).TextDetector;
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

async function detectImageTextWithOcr(file: File): Promise<string> {
  if (typeof window === "undefined") return "";

  const canvas = await imageFileToCanvas(file);
  if (canvas) {
    try {
      const worker = await getCachedOcrWorker();
      if (worker) {
        const res = await Promise.race([
          worker.recognize(canvas),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 15_000)),
        ]);
        const text = res?.data?.text?.trim() ?? "";
        if (text) return text;
      }
    } catch {
      // Fall back to Chromium TextDetector if worker fetch fails offline
    }
  }

  return detectImageTextWithNativeDetector(file);
}

/**
 * Reconstructs spatial rows (top-to-bottom Y, left-to-right X) from PDF.js text items
 * so two-column Indian GST bills keep labels aligned with their totals.
 */
async function extractTextWithPdfJs(buffer: ArrayBuffer): Promise<string> {
  if (typeof window === "undefined" || typeof DOMMatrix === "undefined") {
    return "";
  }

  try {
    const pdfjsLib = await import("pdfjs-dist");
    if (!pdfWorkerConfigured) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      pdfWorkerConfigured = true;
    }

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdfDoc = await loadingTask.promise;
    const pageTexts: string[] = [];

    try {
      const maxPages = Math.min(pdfDoc.numPages, 4);
      for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
        const page = await pdfDoc.getPage(pageNo);
        const textContent = await page.getTextContent();

        const rows: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];
        for (const rawItem of textContent.items) {
          if (!("str" in rawItem) || !("transform" in rawItem)) continue;
          const str = rawItem.str.trim();
          if (!str) continue;
          const x = Number(rawItem.transform[4] ?? 0);
          const y = Number(rawItem.transform[5] ?? 0);
          const existingRow = rows.find((r) => Math.abs(r.y - y) <= 3.5);
          if (existingRow) {
            existingRow.items.push({ x, str });
          } else {
            rows.push({ y, items: [{ x, str }] });
          }
        }

        rows.sort((a, b) => b.y - a.y);
        for (const row of rows) {
          row.items.sort((a, b) => a.x - b.x);
          pageTexts.push(row.items.map((i) => i.str).join(" "));
        }
      }

      const joined = pageTexts.join("\n").trim();
      if (joined.length >= 25) {
        return joined;
      }

      // Scanned image-only PDF fallback: render page 1 (and page 2) and run Tesseract OCR
      const ocrPages: string[] = [];
      const maxOcrPages = Math.min(pdfDoc.numPages, 2);
      const worker = await getCachedOcrWorker();
      if (worker && typeof document !== "undefined") {
        for (let pageNo = 1; pageNo <= maxOcrPages; pageNo++) {
          const page = await pdfDoc.getPage(pageNo);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const prepped = preprocessReceiptCanvas(canvas);
          const res = await worker.recognize(prepped);
          if (res.data?.text?.trim()) {
            ocrPages.push(res.data.text.trim());
          }
        }
      }
      return ocrPages.join("\n").trim() || joined;
    } finally {
      await pdfDoc.cleanup();
      await loadingTask.destroy();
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
        ? raw
            .replace(/<\/(?:tr|p|div|li|h\d)>/gi, "\n")
            .replace(/<[^>]+>/g, " ")
            .replace(/[ \t]+/g, " ")
            .trim()
        : raw;
    return { text: cleaned, source: "text" };
  }

  if (mime === "application/pdf" || lowerName.endsWith(".pdf")) {
    try {
      const buf = await readFileAsArrayBuffer(file);
      const spatialText = await extractTextWithPdfJs(buf);
      if (spatialText.trim()) {
        return { text: spatialText, source: "pdf" };
      }
      const fallbackPdfText = await extractTextFromPdfBytesFallback(buf);
      if (fallbackPdfText.trim()) {
        return { text: fallbackPdfText, source: "pdf" };
      }
    } catch {
      // Fallback safely without fabricating numbers from filenames
    }
    return { text: "", source: "filename" };
  }

  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif|heic|avif)$/i.test(lowerName)) {
    const ocrText = await detectImageTextWithOcr(file);
    if (ocrText.trim()) {
      return { text: ocrText, source: "ocr" };
    }
    return { text: "", source: "filename" };
  }

  return { text: "", source: "filename" };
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

  // 1. Multi-row CSV ledger exports
  if (source === "csv" || lowerName.endsWith(".csv")) {
    const csvResult = importExpensesFromCsv(rawText, categoryNames, []);
    if (csvResult.imported.length > 0) {
      return csvResult.imported.map((item, idx) => ({
        draftId: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file: idx === 0 ? file : undefined,
        fileName,
        date: item.date,
        category: item.category,
        description: item.description || "CSV Expense",
        paymentMethod: detectIndianPaymentMethod(String(item.paymentMethod || "")),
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

  // 2. Micro-Level Indian Receipt & UPI Intelligence Engine
  const inference = inferIndianReceipt(rawText, fileName, categoryNames);
  const date = extractDateFromText(rawText, fallbackIso);
  const amount = inference.amount ?? 0;

  return [
    {
      draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      fileName,
      date,
      category: inference.category,
      description: inference.merchant,
      paymentMethod: inference.paymentMethod,
      amount,
      from: inference.route.from,
      to: inference.route.to,
      claim: "No",
      claimStatus: "",
      confidence: amount !== 0 ? inference.confidence : "needs-amount",
      extractionSource: source,
      matchedLabel: inference.matchedLabel,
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
