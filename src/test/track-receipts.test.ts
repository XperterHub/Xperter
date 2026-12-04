import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  disconnectGoogleDrive,
  getDriveAccessToken,
  setDriveAccessTokenInMemory,
} from "@/lib/google-drive-vault";
import { DEFAULT_CATEGORY_CONFIGS } from "@/lib/track-tracker";
import {
  classifyReceiptCategory,
  detectPaymentMethod,
  extractAmountFromText,
  extractDateFromText,
  extractTravelRoute,
  parseReceiptFiles,
  parseReceiptTextToDrafts,
  syncExpensesLedgerToTrackDrive,
  uploadReceiptFileToTrackDrive,
} from "@/lib/track-receipts";

const CATEGORY_NAMES = DEFAULT_CATEGORY_CONFIGS.map((c) => c.name);

describe("Track Receipt Auto-Parser & Google Drive Sync", () => {
  beforeEach(() => {
    window.localStorage.clear();
    disconnectGoogleDrive();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    disconnectGoogleDrive();
  });

  it("extracts amount, date, category, payment method, and travel route from unstructured receipt text", async () => {
    const swiggyReceipt = `
      Swiggy Instamart / WOW! China Order
      Date: 2026-12-02
      Paid via Google Pay UPI
      Subtotal: ₹400.00
      Grand Total: ₹450.50
    `;
    expect(extractAmountFromText(swiggyReceipt)).toBe(450.5);
    expect(extractDateFromText(swiggyReceipt, "2026-12-04")).toBe("2026-12-02");
    expect(classifyReceiptCategory(swiggyReceipt, CATEGORY_NAMES)).toBe("Food & Dining");
    expect(detectPaymentMethod(swiggyReceipt)).toBe("UPI");

    const flightReceipt = new File(
      [
        "IndiGo Flight Boarding Receipt\nDate: 03-12-2026\nFrom: Bengaluru BLR\nTo: Chennai MAA\nPaid via Credit Card\nAmount Paid: ₹4,250",
      ],
      "indigo_ticket.txt",
      { type: "text/plain" },
    );

    const parsed = await parseReceiptFiles([flightReceipt], "2026-12-04", CATEGORY_NAMES);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      fileName: "indigo_ticket.txt",
      date: "2026-12-03",
      category: "Travel",
      paymentMethod: "Credit Card",
      amount: 4250,
      from: "Bengaluru BLR",
      to: "Chennai MAA",
      confidence: "high",
    });

    expect(extractTravelRoute("Erode to KR Puram INR 839")).toEqual({
      from: "Erode",
      to: "KR Puram",
    });
  });

  it("parses PDF literal streams and bulk multi-row CSV receipt batches", async () => {
    const rawPdf = `%PDF-1.4
1 0 obj << /Type /Page >> endobj
BT (Apollo Pharmacy Receipt) Tj (Date: 2026-12-01) Tj (Paid by Debit Card) Tj (Total Payable: Rs. 680.25) Tj ET
%%EOF`;
    const pdfFile = new File([rawPdf], "apollo_pharmacy.pdf", { type: "application/pdf" });

    const bulkCsv = [
      "Date,Category,Description,Payment Method,Amount,Claim",
      "2026-12-02,Groceries,Blinkit milk & veggies,UPI,315,No",
      "2026-12-03,Travel,IRCTC Train Ticket,Net Banking,890,Yes",
    ].join("\n");
    const csvFile = new File([bulkCsv], "december_bulk.csv", { type: "text/csv" });

    const drafts = await parseReceiptFiles([pdfFile, csvFile], "2026-12-04", CATEGORY_NAMES);
    expect(drafts).toHaveLength(3);

    expect(drafts[0]).toMatchObject({
      fileName: "apollo_pharmacy.pdf",
      category: "Health",
      paymentMethod: "Debit Card",
      amount: 680.25,
      extractionSource: "pdf",
    });
    expect(drafts[1]).toMatchObject({
      description: "Blinkit milk & veggies",
      category: "Groceries",
      amount: 315,
      claim: "No",
    });
    expect(drafts[2]).toMatchObject({
      description: "IRCTC Train Ticket",
      category: "Travel",
      amount: 890,
      claim: "Yes",
    });

    const imageFallback = parseReceiptTextToDrafts(
      "",
      "IMG_random.jpg",
      "2026-12-04",
      CATEGORY_NAMES,
      "filename",
    );
    expect(imageFallback[0]?.amount).toBe(0);
    expect(imageFallback[0]?.confidence).toBe("needs-amount");
  });

  it("uploads receipts & syncs ledger CSV to connected Google Drive and clears token on 401", async () => {
    setDriveAccessTokenInMemory("test-drive-token", "rider@example.com");

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/drive/v3/files?q=")) {
        return new Response(JSON.stringify({ files: [{ id: "folder-1", name: "Folder" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/upload/drive/v3/files?uploadType=multipart")) {
        return new Response(
          JSON.stringify({
            id: "uploaded-file-1",
            name: "receipt.txt",
            webViewLink: "https://drive.google.com/file/d/uploaded-file-1/view",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "uploaded-file-1", name: "xperter-track-expenses.csv" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["Zomato lunch ₹340"], "zomato.txt", { type: "text/plain" });
    const receiptRes = await uploadReceiptFileToTrackDrive({
      file,
      dateIso: "2026-12-04",
      category: "Food & Dining",
      description: "Zomato lunch",
    });

    expect(receiptRes).toMatchObject({
      driveFileId: "uploaded-file-1",
      webViewLink: "https://drive.google.com/file/d/uploaded-file-1/view",
    });

    const ledgerRes = await syncExpensesLedgerToTrackDrive([
      {
        id: "e1",
        date: "2026-12-04",
        category: "Food & Dining",
        description: "Zomato lunch",
        paymentMethod: "UPI",
        amount: 340,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 1,
      },
    ]);
    expect(ledgerRes?.driveFileId).toBe("uploaded-file-1");

    // Verify 401 clears stale Drive access token truthfully
    fetchMock.mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));
    await expect(syncExpensesLedgerToTrackDrive([])).rejects.toThrow(/expired|authorization/i);
    expect(getDriveAccessToken()).toBeNull();
  });
});
