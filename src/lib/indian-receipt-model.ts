import { roundCurrency, type TrackPaymentMethod } from "@/lib/track-tracker";

export type IndianReceiptArchetype =
  | "upi_slip"
  | "food_delivery"
  | "retail_pos"
  | "ecommerce_invoice"
  | "travel_ticket"
  | "utility_medical"
  | "generic";

export interface AmountCandidateEvaluation {
  amount: number;
  score: number;
  lineIndex: number;
  labelContext: string;
  reasons: string[];
}

export interface IndianReceiptInference {
  amount: number | null;
  confidence: "high" | "medium" | "needs-amount";
  archetype: IndianReceiptArchetype;
  category: string;
  paymentMethod: TrackPaymentMethod;
  merchant: string;
  route: { from: string; to: string };
  matchedLabel: string;
  candidates: AmountCandidateEvaluation[];
}

// ----------------------------------------------------------------------------
// Trained Micro-Model Lexicons (Curated from Indian Merchants, POS, GST & UPI)
// ----------------------------------------------------------------------------

const ARCHETYPE_SIGNALS: Array<{ archetype: IndianReceiptArchetype; keywords: string[]; minHits: number }> = [
  {
    archetype: "upi_slip",
    minHits: 1,
    keywords: [
      "upi transaction id",
      "upi ref",
      "utr",
      "rrn",
      "vpa",
      "google pay",
      "gpay",
      "phonepe",
      "paytm",
      "bhim",
      "paid successfully",
      "transaction successful",
      "debited from",
      "credited to",
      "banking name",
      "@okaxis",
      "@okicici",
      "@oksbi",
      "@okhdfcbank",
      "@ybl",
      "@ibl",
      "@axl",
      "@paytm",
    ],
  },
  {
    archetype: "travel_ticket",
    minHits: 1,
    keywords: [
      "pnr",
      "boarding pass",
      "indigo",
      "6e",
      "air india",
      "akasa",
      "vistara",
      "spicejet",
      "irctc",
      "indian railways",
      "redbus",
      "abhibus",
      "makemytrip",
      "goibibo",
      "easemytrip",
      "cleartrip",
      "uber",
      "ola",
      "rapido",
      "namma yatri",
      "blusmart",
      "fastag",
      "trip total",
      "total fare",
    ],
  },
  {
    archetype: "food_delivery",
    minHits: 1,
    keywords: [
      "swiggy",
      "zomato",
      "eatclub",
      "magicpin",
      "fssai",
      "packaging charge",
      "restaurant gst",
      "haldiram",
      "bikanervala",
      "saravana bhavan",
      "adyar ananda bhavan",
      "chai point",
      "third wave",
      "blue tokai",
      "starbucks",
      "domino",
      "pizza hut",
      "kfc",
      "mcdonald",
      "burger king",
      "biryani",
      "dhaba",
      "darshini",
    ],
  },
  {
    archetype: "retail_pos",
    minHits: 1,
    keywords: [
      "d-mart",
      "dmart",
      "avenue supermarts",
      "reliance smart",
      "reliance fresh",
      "jiomart",
      "bigbasket",
      "blinkit",
      "zepto",
      "instamart",
      "bbnow",
      "spencer",
      "more retail",
      "ratnadeep",
      "star bazaar",
      "total items",
      "total qty",
      "your savings",
      "you saved",
      "cash tendered",
      "cash memo",
      "kirana",
    ],
  },
  {
    archetype: "ecommerce_invoice",
    minHits: 1,
    keywords: [
      "amazon.in",
      "amazon seller",
      "flipkart",
      "myntra",
      "ajio",
      "nykaa",
      "meesho",
      "tata cliq",
      "croma",
      "reliance digital",
      "decathlon",
      "place of supply",
      "sold by",
      "ship to",
      "billing address",
    ],
  },
  {
    archetype: "utility_medical",
    minHits: 1,
    keywords: [
      "apollo pharmacy",
      "medplus",
      "1mg",
      "pharmeasy",
      "netmeds",
      "lal pathlabs",
      "thyrocare",
      "bescom",
      "tneb",
      "tangedco",
      "msedcl",
      "mahavitaran",
      "tata power",
      "adani electricity",
      "bwssb",
      "indraprastha gas",
      "mahanagar gas",
      "airtel",
      "jiofiber",
      "act fibernet",
      "consumer no",
      "patient name",
    ],
  },
];

const CATEGORY_SIGNALS: Array<{ category: string; keywords: string[]; weight?: number }> = [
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
      "indian railways",
      "railway",
      "train ticket",
      "redbus",
      "abhibus",
      "bus ticket",
      "boarding pass",
      "pnr",
      "hotel",
      "makemytrip",
      "goibibo",
      "easemytrip",
      "yatra",
      "cleartrip",
      "oyo",
      "airbnb",
      "treebo",
      "fabhotel",
      "airport",
      "toll",
      "fastag",
      "expressway",
    ],
  },
  {
    category: "Food & Dining",
    keywords: [
      "swiggy",
      "zomato",
      "eatclub",
      "magicpin",
      "restaurant",
      "cafe",
      "coffee",
      "starbucks",
      "third wave",
      "blue tokai",
      "chai point",
      "cafe coffee day",
      "haldiram",
      "bikanervala",
      "saravana bhavan",
      "adyar ananda bhavan",
      "a2b",
      "barbeque nation",
      "kfc",
      "mcdonald",
      "burger king",
      "subway",
      "domino",
      "pizza hut",
      "biryani",
      "thali",
      "masala dosa",
      "idli",
      "dinner",
      "lunch",
      "breakfast",
      "bakery",
      "sweet",
      "mithai",
      "dhaba",
      "darshini",
      "udupi",
      "bistro",
      "dining",
      "wow! china",
      "wow china",
      "eats",
      "fssai",
    ],
  },
  {
    category: "Groceries",
    keywords: [
      "bigbasket",
      "bbnow",
      "blinkit",
      "zepto",
      "instamart",
      "swiggy instamart",
      "dmart",
      "d-mart",
      "avenue supermarts",
      "reliance smart",
      "reliance fresh",
      "jiomart",
      "more retail",
      "spencer",
      "ratnadeep",
      "star bazaar",
      "nature's basket",
      "supermarket",
      "kirana",
      "provision",
      "grocery",
      "groceries",
      "vegetables",
      "fruits",
      "atta",
      "basmati",
      "paneer",
      "curd",
      "dahi",
      "milk",
      "nandini",
      "amul",
      "mother dairy",
    ],
  },
  {
    category: "Transport",
    keywords: [
      "uber",
      "ola",
      "rapido",
      "namma yatri",
      "blusmart",
      "meru",
      "namma metro",
      "delhi metro",
      "dmrc",
      "bmrc",
      "mumbai metro",
      "hyderabad metro",
      "bmtc",
      "best bus",
      "auto fare",
      "auto rickshaw",
      "cab",
      "taxi",
      "petrol",
      "diesel",
      "cng",
      "fuel",
      "indianoil",
      "indian oil",
      "bharat petroleum",
      "bpcl",
      "hpcl",
      "hindustan petroleum",
      "jiobp",
      "nayara",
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
      "tangedco",
      "msedcl",
      "mahavitaran",
      "tata power",
      "adani electricity",
      "cesc",
      "bses",
      "uppcl",
      "pspcl",
      "tsspdcl",
      "apspdcl",
      "water bill",
      "bwssb",
      "jal board",
      "piped gas",
      "indraprastha gas",
      "igl",
      "mahanagar gas",
      "mgl",
      "adani gas",
      "indane",
      "bharatgas",
      "hp gas",
      "cylinder",
      "broadband",
      "act fibernet",
      "airtel",
      "jiofiber",
      "jio",
      "vodafone",
      "bsnl",
      "recharge",
      "postpaid",
      "prepaid",
      "dth",
      "tata play",
      "billdesk",
      "bharat billpay",
      "bbps",
      "utility",
    ],
  },
  {
    category: "Shopping",
    keywords: [
      "amazon.in",
      "amazon",
      "flipkart",
      "myntra",
      "ajio",
      "nykaa",
      "meesho",
      "tata cliq",
      "snapdeal",
      "firstcry",
      "lenskart",
      "decathlon",
      "croma",
      "vijay sales",
      "reliance digital",
      "westside",
      "zudio",
      "pantaloons",
      "shoppers stop",
      "lifestyle",
      "max fashion",
      "tanishq",
      "apparel",
      "footwear",
      "electronics",
      "ikea",
    ],
  },
  {
    category: "Health",
    keywords: [
      "pharmacy",
      "chemist",
      "medical store",
      "apollo pharmacy",
      "apollo hospital",
      "medplus",
      "1mg",
      "tata 1mg",
      "pharmeasy",
      "netmeds",
      "truemeds",
      "dr lal pathlabs",
      "lal pathlabs",
      "thyrocare",
      "metropolis",
      "diagnostics",
      "pathology",
      "hospital",
      "clinic",
      "consultation",
      "opd",
      "medicine",
      "tablets",
      "capsule",
      "dental",
      "practo",
    ],
  },
  {
    category: "Education",
    keywords: [
      "udemy",
      "coursera",
      "edx",
      "upgrad",
      "scaler",
      "physics wallah",
      "byju",
      "unacademy",
      "tuition",
      "university",
      "college",
      "school fee",
      "exam fee",
      "stationery",
      "books",
      "crossword",
      "certification",
      "course",
    ],
  },
  {
    category: "Entertainment",
    keywords: [
      "bookmyshow",
      "district",
      "pvr",
      "inox",
      "cinepolis",
      "cinema",
      "movie",
      "concert",
      "ticketnew",
      "paytm insider",
      "wonderla",
      "imagicaa",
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
      "sonyliv",
      "zee5",
      "icloud",
      "google one",
      "adobe",
      "openai",
      "chatgpt",
      "notion",
      "figma",
      "zomato gold",
      "swiggy one",
      "subscription",
      "auto-debit",
      "mandate",
      "renewal",
    ],
  },
  {
    category: "Rent / Housing",
    keywords: [
      "rent",
      "house rent",
      "pg rent",
      "hostel",
      "landlord",
      "lease",
      "society maintenance",
      "maintenance charge",
      "nobroker",
      "mygate",
      "brokerage",
      "security deposit",
    ],
  },
];

const PAYMENT_RULES: Array<{ method: TrackPaymentMethod; keywords: string[] }> = [
  {
    method: "UPI",
    keywords: [
      "upi",
      "gpay",
      "google pay",
      "phonepe",
      "paytm",
      "bhim",
      "cred",
      "amazon pay",
      "vpa",
      "utr",
      "upi ref",
      "@okaxis",
      "@okicici",
      "@oksbi",
      "@okhdfcbank",
      "@ybl",
      "@ibl",
      "@axl",
      "@paytm",
      "@ptyes",
    ],
  },
  {
    method: "Credit Card",
    keywords: [
      "credit card",
      "visa credit",
      "mastercard credit",
      "rupay credit",
      "amex",
      "diners",
      "cc ending",
      "cr card",
    ],
  },
  {
    method: "Debit Card",
    keywords: ["debit card", "atm card", "visa debit", "rupay debit", "maestro", "dc ending", "pos card"],
  },
  {
    method: "Net Banking",
    keywords: ["net banking", "netbanking", "neft", "imps", "rtgs", "bank transfer"],
  },
  {
    method: "Cash",
    keywords: ["paid by cash", "cash payment", "cash tender", "cash tendered", "cash memo", "by cash"],
  },
];

// Camera, WhatsApp, Scanner & generic screenshot filenames must NEVER feed digits to amounts
const CAMERA_FILENAME_REGEX =
  /^(?:whatsapp[\s_-]*image|screenshot|img|pxl|dsc|dcim|scan|camscanner|photo|image|document|doc|receipt)[\s_-]*[\d_-]*/i;

/** Repairs common Indian OCR formatting issues without distorting valid digits. */
export function normalizeIndianReceiptOcrText(rawText: string): string {
  return rawText
    .replace(/\u00a0|\u200b/g, " ")
    .replace(/[₨]/g, "₹")
    // Common misread currency prefixes right before formatted digits
    .replace(/(^|[\s:=-])[?*~](?=\s*\d[\d,]*(?:\.\d{1,2})?\b)/gm, "$1₹")
    .replace(/\b(?:rs|re|inr)[.:\-]?\s*/gi, "₹")
    // Join OCR spaced decimals like "450 . 50" or "1,250. 00"
    .replace(/(\d)\s*\.\s*(\d{2})\b/g, "$1.$2")
    // Repair 'O' in numeric decimal strings like "450.O0" or "1O5.00"
    .replace(/(\d)[oO](\.\d{2}\b)/g, "$10$2")
    .replace(/(\d+\.)[oO](\d)\b/g, "$10$2")
    .replace(/(\d+\.\d)[oO]\b/g, "$10");
}

function matchAvailableCategory(candidate: string, categoryNames: string[]): string {
  const exact = categoryNames.find((c) => c.toLowerCase() === candidate.toLowerCase());
  if (exact) return exact;
  return categoryNames.find((c) => c.toLowerCase() === "other") ?? categoryNames[0] ?? "Other";
}

export function detectIndianReceiptArchetype(text: string): IndianReceiptArchetype {
  const lower = text.toLowerCase();
  let best: IndianReceiptArchetype = "generic";
  let bestHits = 0;

  for (const spec of ARCHETYPE_SIGNALS) {
    let hits = 0;
    for (const kw of spec.keywords) {
      if (lower.includes(kw)) hits++;
    }
    if (hits >= spec.minHits && hits > bestHits) {
      bestHits = hits;
      best = spec.archetype;
    }
  }
  return best;
}

export function classifyIndianReceiptCategory(text: string, categoryNames: string[]): string {
  const lower = text.toLowerCase();
  let bestCat = "Other";
  let bestScore = 0;

  for (const rule of CATEGORY_SIGNALS) {
    // Sort longer phrases first so sub-phrases don't double-count against the same text span
    const sortedKeywords = [...rule.keywords].sort((a, b) => b.length - a.length);
    const counted: string[] = [];
    let score = 0;
    for (const kw of sortedKeywords) {
      if (lower.includes(kw) && !counted.some((prev) => prev.includes(kw))) {
        counted.push(kw);
        score += kw.length >= 8 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = rule.category;
    }
  }
  return matchAvailableCategory(bestCat, categoryNames);
}

export function detectIndianPaymentMethod(text: string): TrackPaymentMethod {
  const lower = text.toLowerCase();
  // Credit/Debit explicitly wins if both UPI promo footer & card payment appear
  const explicitCard = PAYMENT_RULES.find(
    (r) =>
      (r.method === "Credit Card" || r.method === "Debit Card") &&
      r.keywords.some((kw) => lower.includes(kw)),
  );
  if (explicitCard && !/\bpaid\s+(?:via|by|using)\s+upi\b/i.test(lower)) {
    return explicitCard.method;
  }

  for (const rule of PAYMENT_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.method;
    }
  }
  return "UPI";
}

function parseIndianNumberToken(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, "").replace(/\/-$/, "").trim();
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  if (Math.abs(parsed) > 10_000_000) return null;
  return roundCurrency(parsed);
}

interface RawCandidateToken {
  value: number;
  rawToken: string;
  lineIndex: number;
  startCol: number;
  endCol: number;
  hasCurrencyPrefix: boolean;
  hasIndianComma: boolean;
  hasDecimals: boolean;
  hasNegativeSign: boolean;
  hasSlashDash: boolean;
}

const STRONG_TOTAL_REGEX =
  /\b(?:grand\s*total|net\s*payable|total\s*payable|amount\s*payable|final\s*payable|final\s*amount|bill\s*total|invoice\s*total|net\s*amount\s*payable|payable\s*amount|amount\s*paid|total\s*paid|paid\s*successfully|payment\s*of|transaction\s*amount|debited\s*for|total\s*fare|trip\s*total|order\s*total|total\s*\(\s*incl(?:\.|usive)?|to\s*pay)\b/i;

const MODERATE_TOTAL_REGEX =
  /\b(?:net\s*amt|net\s*amount|net\s*total|bill\s*amt|bill\s*amount|total\s*bill|total\s*amt|total\s*amount|total\s*due|balance\s*due|paid\s*amount|total)\b/i;

const UPI_PRIMARY_REGEX =
  /\b(?:paid\s*to|sent\s*to|successfully\s*paid|completed|transaction\s*successful|amount)\b/i;

const TRAP_SAVINGS_REGEX =
  /\b(?:you\s*saved|your\s*savings|total\s*savings|saved\s*₹|savings|cashback|supercoins|coins\s*earned|reward\s*points|loyalty\s*points)\b/i;

const TRAP_TENDER_CHANGE_REGEX =
  /\b(?:cash\s*tendered|amount\s*tendered|tendered|balance\s*returned|change\s*returned|change\s*due|available\s*balance|closing\s*balance|wallet\s*balance)\b/i;

const TRAP_TAX_REGEX = /\b(?:cgst|sgst|igst|utgst|ugst|cess|vat|taxable|tax\s*amount|total\s*gst|total\s*tax)\b/i;

const TRAP_RATE_DISCOUNT_REGEX = /\b(?:mrp|unit\s*price|rate|list\s*price|was\s*₹|discount|coupon|promo\s*off|instant\s*off)\b/i;

const TRAP_SUBTOTAL_FEE_REGEX =
  /\b(?:sub\s*total|subtotal|sub-total|item\s*total|base\s*fare|food\s*total|cart\s*total|delivery\s*fee|delivery\s*charge|packaging|packing\s*charge|platform\s*fee|handling\s*charge|convenience\s*fee|service\s*charge|tip|round\s*off|rounding)\b/i;

const TRAP_NON_MONEY_LABEL_REGEX =
  /\b(?:total\s*items|total\s*qty|no\.?\s*of\s*items|articles|units|qty|quantity|gstin|fssai|hsn|sac|utr|rrn|ref\s*no|transaction\s*id|txn\s*id|order\s*id|order\s*no|invoice\s*no|bill\s*no|consumer\s*no|ca\s*no|account\s*no|mobile|phone|helpline|tel|toll\s*free|pin\s*code|pincode|pnr|flight\s*no|train\s*no|seat)\b/i;

function isDisqualifiedBySurrounding(
  line: string,
  prevLine: string,
  startCol: number,
  endCol: number,
  rawToken: string,
  value: number,
): boolean {
  const afterImmediate = line.slice(endCol, endCol + 14);
  const beforeImmediate = line.slice(Math.max(0, startCol - 20), startCol);

  // Percentage (18%, 2.5%), weight/distance/unit counts, or time/date parts
  if (/^\s*%/.test(afterImmediate)) return true;
  if (/^\s*(?:kg|g|gm|gms|mg|ml|l|ltr|km|m|pcs|pc|units?|items?|hrs?|mins?|sec)\b/i.test(afterImmediate)) {
    return true;
  }
  // Inside date or time punctuation like 04/12/2026 or 22:15:30 or +91-9876543210
  const charBefore = startCol > 0 ? line[startCol - 1]! : " ";
  const charAfter = endCol < line.length ? line[endCol]! : " ";
  if ((charBefore === ":" || charAfter === ":") && !/\btotal|amount|paid\b/i.test(beforeImmediate)) {
    return true;
  }
  if ((charBefore === "/" || charAfter === "/") && !/\/-\s*$/.test(line.slice(endCol, endCol + 3))) {
    return true;
  }
  if ((charBefore === "-" && !/^\s*(?:refund|reversal)/i.test(beforeImmediate)) || (charAfter === "-" && !/\/-/.test(afterImmediate))) {
    // Allow negative numbers ONLY when prefixed nicely, reject hyphenated IDs/dates like 04-12-2026
    if (/\d-\d/.test(line.slice(Math.max(0, startCol - 3), Math.min(line.length, endCol + 3)))) {
      return true;
    }
  }

  // Standalone integer phone numbers, pincodes, GSTIN numbers, masked cards, UTRs
  const digitsOnly = rawToken.replace(/[^\d]/g, "");
  const hasDecimal = /\.\d/.test(rawToken);
  if (!hasDecimal && digitsOnly.length >= 10) return true; // Mobile / UTR / FSSAI / Account
  if (!hasDecimal && (charBefore === "X" || charBefore === "x" || charBefore === "*")) return true;
  if (!hasDecimal && /\*\*\s*$|xx+\s*$|ending\s*$/i.test(beforeImmediate)) return true;
  if (!hasDecimal && digitsOnly.length === 4 && value >= 1900 && value <= 2099) {
    // 4-digit year unless explicitly tagged as total/amount on that exact slot
    if (!/(?:total|amount|paid|payable|fare)\s*[:=\-]?\s*(?:₹\s*)?$/i.test(beforeImmediate)) {
      return true;
    }
  }
  if (!hasDecimal && digitsOnly.length === 6 && /\b(?:pin|pincode|bangalore|bengaluru|chennai|mumbai|delhi|hyderabad|pune|kolkata|india|karnataka|maharashtra|tamil\s*nadu)\b/i.test(`${prevLine} ${line}`)) {
    return true;
  }
  if (!hasDecimal && TRAP_NON_MONEY_LABEL_REGEX.test(beforeImmediate) && !STRONG_TOTAL_REGEX.test(beforeImmediate)) {
    // Catch things like "Invoice No: 412", "Order ID 98421", "Total Items: 14"
    return true;
  }

  return false;
}

function getLocalLeftContext(line: string, startCol: number, prevTokens: RawCandidateToken[]): string {
  const prevOnLine = prevTokens.filter((t) => t.endCol <= startCol);
  const lastPrevEnd = prevOnLine.length > 0 ? prevOnLine[prevOnLine.length - 1]!.endCol : 0;
  return line.slice(lastPrevEnd, startCol).trim();
}

/**
 * Scores every numeric candidate across an Indian receipt using trained
 * contextual, positional, layout, and arithmetic verification weights.
 */
export function extractIndianAmountWithModel(
  rawText: string,
  archetype: IndianReceiptArchetype = detectIndianReceiptArchetype(rawText),
): {
  amount: number | null;
  confidence: "high" | "medium" | "needs-amount";
  matchedLabel: string;
  candidates: AmountCandidateEvaluation[];
} {
  const normalized = normalizeIndianReceiptOcrText(rawText);
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { amount: null, confidence: "needs-amount", matchedLabel: "", candidates: [] };
  }

  const candidateRegex =
    /(?:₹\s*)?(-)?(\d{1,2}(?:,\d{2})+,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(\s*\/-)?(?=\s|$|[^\d.])/g;

  const lineTokens: RawCandidateToken[][] = [];
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]!;
    const prevLine = li > 0 ? lines[li - 1]! : "";
    const tokens: RawCandidateToken[] = [];

    for (const m of line.matchAll(candidateRegex)) {
      const fullMatch = m[0] ?? "";
      const startCol = m.index ?? 0;
      const endCol = startCol + fullMatch.length;
      const hasSlashDash = Boolean(m[4]);
      const numPart = fullMatch.replace(/^₹\s*/, "").replace(/\s*\/-$/, "");
      const hasNeg = m[1] === "-";
      const parsedVal = parseIndianNumberToken(numPart);
      if (parsedVal === null) continue;

      if (isDisqualifiedBySurrounding(line, prevLine, startCol, endCol, numPart, parsedVal)) {
        continue;
      }

      const lookLeft = line.slice(Math.max(0, startCol - 4), startCol);
      const hasCurrency = /^₹/.test(fullMatch) || /₹\s*$/.test(lookLeft);
      const hasIndianComma = /\d,\d{2},\d{3}/.test(numPart);
      const hasDecimals = Boolean(m[3]);

      tokens.push({
        value: Math.abs(parsedVal),
        rawToken: numPart,
        lineIndex: li,
        startCol,
        endCol,
        hasCurrencyPrefix: hasCurrency,
        hasIndianComma,
        hasDecimals,
        hasNegativeSign: hasNeg,
        hasSlashDash,
      });
    }
    lineTokens.push(tokens);
  }

  // First pass: collect subtotal / tax / fee / discount sums for arithmetic consistency verification
  let detectedSubtotal: number | null = null;
  let detectedTaxSum = 0;
  let detectedFeeSum = 0;
  let detectedDiscount = 0;

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]!;
    const tokens = lineTokens[li]!;
    if (tokens.length === 0) continue;
    for (const tok of tokens) {
      const left = getLocalLeftContext(line, tok.startCol, tokens).toLowerCase();
      if (!left) continue;
      if (/\b(?:sub\s*total|subtotal|sub-total|item\s*total|food\s*total|base\s*fare)\b/.test(left)) {
        detectedSubtotal = tok.value;
      } else if (TRAP_TAX_REGEX.test(left)) {
        detectedTaxSum = roundCurrency(detectedTaxSum + tok.value);
      } else if (/\b(?:delivery|packaging|packing|platform|handling|convenience|service\s*charge|tip)\b/.test(left)) {
        detectedFeeSum = roundCurrency(detectedFeeSum + tok.value);
      } else if (/\b(?:discount|coupon|promo\s*off|instant\s*off)\b/.test(left)) {
        detectedDiscount = roundCurrency(detectedDiscount + tok.value);
      }
    }
  }

  const expectedArithmeticTotal =
    detectedSubtotal !== null
      ? roundCurrency(Math.max(0, detectedSubtotal + detectedTaxSum + detectedFeeSum - detectedDiscount))
      : null;
  const expectedTaxInclusiveTotal =
    detectedSubtotal !== null
      ? roundCurrency(Math.max(0, detectedSubtotal + detectedFeeSum - detectedDiscount))
      : null;

  const isRefundDoc = /\b(?:refund\s*processed|refund\s*amount|refunded|credit\s*note|money\s*returned)\b/i.test(
    normalized,
  );

  const evaluations: AmountCandidateEvaluation[] = [];

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]!;
    const prevLine = li > 0 ? lines[li - 1]! : "";
    const prevHasNoTokens = li > 0 && (lineTokens[li - 1]?.length ?? 0) === 0;
    const tokens = lineTokens[li]!;
    const relativePos = lines.length > 1 ? li / (lines.length - 1) : 0.5;

    for (const tok of tokens) {
      const localLeft = getLocalLeftContext(line, tok.startCol, tokens);
      // If current line starts with the currency number & previous line had ONLY text, combine!
      const effectiveLabel =
        localLeft.length >= 2
          ? localLeft
          : prevHasNoTokens
            ? prevLine
            : line.slice(0, tok.startCol).trim();

      let score = 0;
      const reasons: string[] = [];

      // 1. Positive anchor features
      if (STRONG_TOTAL_REGEX.test(effectiveLabel)) {
        score += 110;
        reasons.push("strong-total-label(+110)");
      } else if (
        MODERATE_TOTAL_REGEX.test(effectiveLabel) &&
        !TRAP_SUBTOTAL_FEE_REGEX.test(effectiveLabel) &&
        !TRAP_TAX_REGEX.test(effectiveLabel) &&
        !TRAP_SAVINGS_REGEX.test(effectiveLabel) &&
        !TRAP_NON_MONEY_LABEL_REGEX.test(effectiveLabel)
      ) {
        score += 64;
        reasons.push("moderate-total-label(+64)");
      } else if (archetype === "upi_slip" && (UPI_PRIMARY_REGEX.test(effectiveLabel) || UPI_PRIMARY_REGEX.test(prevLine))) {
        score += 78;
        reasons.push("upi-anchor(+78)");
      }

      // Standalone prominent Rupee amount line (typical in GPay / PhonePe / Paytm top center!)
      if (
        tokens.length === 1 &&
        tok.hasCurrencyPrefix &&
        localLeft.replace(/[₹\s]/g, "").length === 0
      ) {
        score += archetype === "upi_slip" ? 56 : 26;
        reasons.push(archetype === "upi_slip" ? "upi-hero-currency(+56)" : "standalone-currency(+26)");
      }

      if (tok.hasCurrencyPrefix) {
        score += 24;
        reasons.push("rupee-prefix(+24)");
      }
      if (tok.hasSlashDash) {
        score += 22;
        reasons.push("inr-slash-dash(+22)");
      }
      if (tok.hasIndianComma) {
        score += 18;
        reasons.push("indian-comma(+18)");
      }
      if (tok.hasDecimals) {
        score += 10;
        reasons.push("paise-decimals(+10)");
      }

      // Archetype positional prior
      if (archetype === "upi_slip") {
        if (relativePos >= 0.05 && relativePos <= 0.65) {
          score += 18;
          reasons.push("upi-position(+18)");
        }
      } else if (relativePos >= 0.45 && relativePos <= 0.96) {
        score += Math.round(relativePos * 18);
        reasons.push("bill-footer-position");
      }

      // 2. Trained trap penalties
      const trapTarget = localLeft || effectiveLabel;
      if (TRAP_SAVINGS_REGEX.test(trapTarget)) {
        score -= 125;
        reasons.push("trap-savings(-125)");
      }
      if (TRAP_TENDER_CHANGE_REGEX.test(trapTarget)) {
        score -= 100;
        reasons.push("trap-tender-balance(-100)");
      }
      if (TRAP_NON_MONEY_LABEL_REGEX.test(trapTarget) && !STRONG_TOTAL_REGEX.test(trapTarget)) {
        score -= 110;
        reasons.push("trap-id-qty(-110)");
      }
      if (TRAP_TAX_REGEX.test(trapTarget) && !STRONG_TOTAL_REGEX.test(trapTarget)) {
        score -= 88;
        reasons.push("trap-gst(-88)");
      }
      if (TRAP_RATE_DISCOUNT_REGEX.test(trapTarget) && !STRONG_TOTAL_REGEX.test(trapTarget)) {
        score -= 82;
        reasons.push("trap-mrp-discount(-82)");
      }
      if (/\bround\s*off|rounding\b/i.test(trapTarget)) {
        score -= 92;
        reasons.push("trap-roundoff(-92)");
      } else if (TRAP_SUBTOTAL_FEE_REGEX.test(trapTarget) && !STRONG_TOTAL_REGEX.test(trapTarget)) {
        score -= 58;
        reasons.push("trap-subtotal-fee(-58)");
      }

      // Item row penalty: e.g. "1  Masala Dosa   120.00   120.00" when Qty at left on same line
      if (
        tokens.length >= 2 &&
        !STRONG_TOTAL_REGEX.test(trapTarget) &&
        !MODERATE_TOTAL_REGEX.test(trapTarget) &&
        !tok.hasCurrencyPrefix
      ) {
        score -= 34;
        reasons.push("multi-col-item-row(-34)");
      }

      // 3. Accounting verification consistency bonus
      const matchesExpectedSum =
        (expectedArithmeticTotal !== null &&
          expectedArithmeticTotal > 0 &&
          Math.abs(tok.value - expectedArithmeticTotal) <= 2.0) ||
        (expectedTaxInclusiveTotal !== null &&
          expectedTaxInclusiveTotal > 0 &&
          detectedFeeSum + detectedDiscount > 0 &&
          Math.abs(tok.value - expectedTaxInclusiveTotal) <= 2.0);
      if (
        matchesExpectedSum &&
        !TRAP_SUBTOTAL_FEE_REGEX.test(trapTarget) &&
        !TRAP_SAVINGS_REGEX.test(trapTarget)
      ) {
        score += 36;
        reasons.push("subtotal-sum-verified(+36)");
      }

      // Penalize implausible tiny integers (< ₹5 without currency/total label)
      if (tok.value < 5 && !tok.hasCurrencyPrefix && !STRONG_TOTAL_REGEX.test(effectiveLabel)) {
        score -= 40;
        reasons.push("tiny-bare-number(-40)");
      }

      const finalValue =
        (isRefundDoc || (tok.hasNegativeSign && /\brefund|reversal|credit\b/i.test(trapTarget))) &&
        tok.value > 0
          ? -tok.value
          : tok.value;

      evaluations.push({
        amount: finalValue,
        score,
        lineIndex: li,
        labelContext: effectiveLabel || line,
        reasons,
      });
    }
  }

  if (evaluations.length === 0) {
    return { amount: null, confidence: "needs-amount", matchedLabel: "", candidates: [] };
  }

  evaluations.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.lineIndex - a.lineIndex;
  });

  const best = evaluations[0]!;
  if (best.score < 12) {
    return {
      amount: null,
      confidence: "needs-amount",
      matchedLabel: best.labelContext,
      candidates: evaluations,
    };
  }

  return {
    amount: roundCurrency(best.amount),
    confidence: best.score >= 55 ? "high" : "medium",
    matchedLabel: best.labelContext.slice(0, 64),
    candidates: evaluations,
  };
}

/** Extracts Indian merchant/receiver name, avoiding GSTIN, invoice headers, & UPI status chrome. */
export function extractIndianMerchantDescription(
  rawText: string,
  fileName: string,
  archetype: IndianReceiptArchetype,
): string {
  const cleanedText = normalizeIndianReceiptOcrText(rawText);
  const lines = cleanedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Direct UPI receiver ("Paid to Swiggy" / "Paid to: Ramesh Stores" / multi-line "Paid to\nZEPTO")
  if (archetype === "upi_slip") {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]!;
      const inline = l
        .match(/^(?:paid\s+to|sent\s+to|transfer(?:red)?\s+to|to)(?:\s*[:\-]\s*|\s+)(.+)$/i)?.[1]
        ?.trim();
      if (inline && /[a-zA-Z]{2,}/.test(inline) && !/@/.test(inline)) {
        return inline.slice(0, 90);
      }
      if (/^(?:paid\s+to|sent\s+to|transfer(?:red)?\s+to)$/i.test(l) && lines[i + 1]) {
        const next = lines[i + 1]!;
        if (/[a-zA-Z]{2,}/.test(next) && !/@/.test(next)) return next.slice(0, 90);
      }
    }
  }

  // 2. Invoice merchant header filter (skip UPI app chrome & generic labels)
  const skipHeaderRegex =
    /^(?:tax\s*invoice|invoice|receipt|cash\s*memo|bill(?:\s*of\s*supply)?|gstin|fssai|date|time|total|grand\s*total|sub\s*total|amount|order\s*(?:id|no)|bill\s*no|invoice\s*no|payment\s*successful|paid\s*successfully|transaction\s*successful|completed|google\s*pay|phonepe|paytm|bhim|debited|utr|upi|page\s*\d|#|₹?\s*[\d,.\s]+$)/i;

  const merchantLine = lines.find(
    (l) =>
      l.length >= 3 &&
      !skipHeaderRegex.test(l) &&
      !/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z\d][A-Z\d]$/i.test(l) && // GSTIN line
      /[a-zA-Z]{2,}/.test(l),
  );

  if (merchantLine) {
    return merchantLine.slice(0, 90);
  }

  // 3. Clean non-camera filename fallback
  if (!CAMERA_FILENAME_REGEX.test(fileName)) {
    const baseFile = fileName
      .replace(/\.[^.]+$/, "")
      .replace(/[_\-]+/g, " ")
      .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (baseFile) return baseFile.slice(0, 90);
  }

  return "Receipt Expense";
}

/** Checks whether filename carries a deliberate explicit currency tag (never camera timestamps). */
export function extractExplicitFilenameHint(fileName: string): number | null {
  if (CAMERA_FILENAME_REGEX.test(fileName)) return null;
  const base = fileName.replace(/\.[^.]+$/, "");
  const m = base.match(/(?:₹|rs\.?|inr)\s*_?(\d{2,6}(?:\.\d{1,2})?)/i);
  if (m?.[1]) {
    const n = parseIndianNumberToken(m[1]);
    if (n !== null && n > 0 && !(n >= 1900 && n <= 2099)) {
      return n;
    }
  }
  return null;
}

export function extractIndianTravelRoute(text: string): { from: string; to: string } {
  const explicitFrom = text.match(/(?:^|\n)\s*from\s*[:\-]\s*([^\n,;]+)/i)?.[1]?.trim() ?? "";
  const explicitTo = text.match(/(?:^|\n)\s*to\s*[:\-]\s*([^\n,;]+)/i)?.[1]?.trim() ?? "";
  if (explicitFrom || explicitTo) {
    return {
      from: explicitFrom.slice(0, 60),
      to: explicitTo.slice(0, 60),
    };
  }

  // IATA codes e.g. "BLR -> HYD" or "DEL - BOM" or "Bengaluru to Mumbai"
  const inlineRoute = text.match(
    /\b([A-Za-z][A-Za-z0-9\s]{1,28}?)\s*(?:->|→|\bto\b)\s*([A-Za-z][A-Za-z0-9\s]{1,28}?)(?=\s*(?:on|for|₹|rs\.?|inr|\$|\d{2,}|\n|$))/i,
  );
  if (inlineRoute?.[1] && inlineRoute?.[2]) {
    return {
      from: inlineRoute[1].replace(/[_-]+/g, " ").trim().slice(0, 60),
      to: inlineRoute[2].replace(/[_-]+/g, " ").trim().slice(0, 60),
    };
  }

  return { from: "", to: "" };
}

/**
 * Full end-to-end micro-model inference for Indian receipts, bills & UPI slips.
 */
export function inferIndianReceipt(
  rawText: string,
  fileName: string,
  categoryNames: string[],
): IndianReceiptInference {
  const cleanNameSignal = CAMERA_FILENAME_REGEX.test(fileName)
    ? ""
    : fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  const classificationText = `${rawText}\n${cleanNameSignal}`;

  const archetype = detectIndianReceiptArchetype(classificationText);
  const category = classifyIndianReceiptCategory(classificationText, categoryNames);
  const paymentMethod = detectIndianPaymentMethod(classificationText);
  const merchant = extractIndianMerchantDescription(rawText, fileName, archetype);
  const route =
    category.toLowerCase() === "travel"
      ? extractIndianTravelRoute(classificationText)
      : { from: "", to: "" };

  let amountResult = extractIndianAmountWithModel(rawText, archetype);
  if (amountResult.amount === null) {
    const filenameHint = extractExplicitFilenameHint(fileName);
    if (filenameHint !== null) {
      amountResult = {
        amount: filenameHint,
        confidence: "medium",
        matchedLabel: "Filename currency hint",
        candidates: amountResult.candidates,
      };
    }
  }

  return {
    amount: amountResult.amount,
    confidence: amountResult.confidence,
    archetype,
    category,
    paymentMethod,
    merchant,
    route,
    matchedLabel: amountResult.matchedLabel,
    candidates: amountResult.candidates,
  };
}
