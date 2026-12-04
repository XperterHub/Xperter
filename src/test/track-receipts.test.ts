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

  it("accurately extracts amounts from Indian UPI slips, POS bills, GST invoices, PDF TJ arrays & noisy OCR", async () => {
    // 1. Google Pay (GPay) dark/light slip with 12-digit UTR & masked account trap
    const gpaySlip = `
      Google Pay
      Paid to Swiggy
      swiggy@okaxis
      ₹485
      Completed
      3 Dec 2026, 8:42 PM
      UPI transaction ID: 433819204812
      Debited from HDFC A/c XX4821
    `;
    const gpayDraft = parseReceiptTextToDrafts(
      gpaySlip,
      "WhatsApp Image 2026-12-03 at 20.43.11.jpeg",
      "2026-12-04",
      CATEGORY_NAMES,
      "ocr",
    )[0]!;
    expect(gpayDraft.amount).toBe(485);
    expect(gpayDraft.category).toBe("Food & Dining");
    expect(gpayDraft.paymentMethod).toBe("UPI");
    expect(gpayDraft.description).toBe("Swiggy");
    expect(gpayDraft.confidence).toBe("high");

    // 2. D-Mart thermal slip with MRP, Item rows, Total Qty, CGST/SGST, Round Off, Cash Tendered, Balance Returned & You Saved traps
    const dmartSlip = `
      D-MART (Avenue Supermarts Ltd)
      GSTIN: 27AABCA1234F1Z5
      Bill No: DM-89210  Date: 03/12/2026
      1 AMUL TAAZA MILK 1L   1  MRP 54.00   52.00
      2 FORTUNE OIL 1L       2  MRP 165.00 280.00
      Total Items: 2   Total Qty: 3
      Sub Total                      332.00
      CGST @2.5%                       8.30
      SGST @2.5%                       8.30
      Round Off                        0.40
      Net Amount Payable            ₹349.00
      Cash Tendered                 ₹500.00
      Balance Returned              ₹151.00
      *** YOU SAVED ₹48.00 TODAY ***
    `;
    const dmartDraft = parseReceiptTextToDrafts(
      dmartSlip,
      "dmart_bill.txt",
      "2026-12-04",
      CATEGORY_NAMES,
      "ocr",
    )[0]!;
    expect(dmartDraft.amount).toBe(349);
    expect(dmartDraft.category).toBe("Groceries");
    expect(dmartDraft.paymentMethod).toBe("Cash");

    // 3. Zomato order with split multi-line Grand Total, packaging, platform fee, coupon discount & GST traps
    const zomatoOrder = `
      Zomato Order Summary
      Meghana Foods, Koramangala
      Item Total                 ₹440.00
      Packaging Charges           ₹25.00
      Platform Fee                 ₹6.00
      Coupon Discount            -₹75.00
      CGST @2.5%                   ₹8.25
      SGST @2.5%                   ₹8.25
      Grand Total (Incl. all taxes)
      ₹ 412.50
      Paid via PhonePe UPI
    `;
    const zomatoDraft = parseReceiptTextToDrafts(
      zomatoOrder,
      "zomato_order.txt",
      "2026-12-04",
      CATEGORY_NAMES,
      "text",
    )[0]!;
    expect(zomatoDraft.amount).toBe(412.5);
    expect(zomatoDraft.category).toBe("Food & Dining");
    expect(zomatoDraft.paymentMethod).toBe("UPI");

    // 4. Amazon.in Lakh format (1,25,450.00) + Pin Code + Savings trap
    const amazonInvoice = `
      Amazon.in Tax Invoice
      Sold By: Appario Retail Pvt Ltd, Bengaluru 560001
      Invoice No: BLR4-99812
      MacBook Air M3   MRP ₹1,39,900.00
      Total Amount Payable: ₹1,25,450.00
      Paid using HDFC Credit Card Ending 9012
      You Saved ₹14,450.00
    `;
    const amazonDraft = parseReceiptTextToDrafts(
      amazonInvoice,
      "amazon_invoice.txt",
      "2026-12-04",
      CATEGORY_NAMES,
      "pdf",
    )[0]!;
    expect(amazonDraft.amount).toBe(125450);
    expect(amazonDraft.category).toBe("Shopping");
    expect(amazonDraft.paymentMethod).toBe("Credit Card");

    // 5. BESCOM Utility bill with Consumer No, Due Date & Bill Amount + PhonePe UPI Cashback trap
    const bescomSlip = `
      BESCOM Electricity Bill Payment
      Consumer No: 9812340112
      Total Payable: ₹1,840/-
      Cashback Earned: ₹20
      Paid via Paytm UPI
    `;
    const bescomDraft = parseReceiptTextToDrafts(
      bescomSlip,
      "bescom.txt",
      "2026-12-04",
      CATEGORY_NAMES,
      "ocr",
    )[0]!;
    expect(bescomDraft.amount).toBe(1840);
    expect(bescomDraft.category).toBe("Utilities & Bills");
    expect(bescomDraft.paymentMethod).toBe("UPI");

    // 6. Noisy OCR decimal & currency recovery + PDF TJ array operator
    const noisyOcr = `
      Third Wave Coffee
      Subtotal 380.00
      Grand Total: ? 450 . 50
    `;
    expect(extractAmountFromText(noisyOcr)).toBe(450.5);

    const pdfWithTjArray = `%PDF-1.4
1 0 obj << /Type /Page >> endobj
BT [(Zomato) -120 (Dining)] TJ [(Grand) -80 (Total:) -100 (Rs. 1,248.00)] TJ ET
%%EOF`;
    const pdfTjFile = new File([pdfWithTjArray], "zomato_tj.pdf", { type: "application/pdf" });
    const [tjDraft] = await parseReceiptFiles([pdfTjFile], "2026-12-04", CATEGORY_NAMES);
    expect(tjDraft?.amount).toBe(1248);
    expect(tjDraft?.extractionSource).toBe("pdf");

    // 7. WhatsApp / Screenshot camera timestamp filenames with no OCR text MUST NOT invent fake amounts
    const emptyPhotoFile = new File([new Uint8Array([1, 2, 3])], "WhatsApp Image 2026-12-04 at 22.15.30.jpeg", {
      type: "image/jpeg",
    });
    const [photoDraft] = await parseReceiptFiles([emptyPhotoFile], "2026-12-04", CATEGORY_NAMES);
    expect(photoDraft?.amount).toBe(0);
    expect(photoDraft?.confidence).toBe("needs-amount");
  });
});
