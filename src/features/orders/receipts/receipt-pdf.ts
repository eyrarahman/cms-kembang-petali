
import { jsPDF } from "jspdf";
import { formatRM } from "@/features/checkout/format";

type ReceiptItem = {
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
};

export type ReceiptData = {
    reference: string;
    orderDate: string;
    customer: string;
    phone?: string;
    items: ReceiptItem[];
    total: number;
};

const margin = 16;
const right = 194;
const bottom = 278;
const lineHeight = 5;
const malaysiaDate = new Intl.DateTimeFormat("en-MY", { dateStyle: "medium", timeZone: "Asia/Kuala_Lumpur" });

export function createReceiptPdf(receipt: ReceiptData) {
    const pdf = new jsPDF({ format: "a4", putOnlyUsedFonts: true });
    const title = "Order receipt";
    const center = (margin + right) / 2;
    const receiptNumber = `RCP-${receipt.reference}`;
    pdf.setProperties({ title: `${title} ${receipt.reference}`, author: "Kembang Petali" });

    let y = 0;
    function header() {
        pdf.setTextColor("#881337").setFont("helvetica", "bold").setFontSize(13);
        pdf.text(title, center, 19, { align: "center" });
        pdf.setTextColor("#374151").setFont("helvetica", "normal").setFontSize(9);
        pdf.text(`Order ${receipt.reference}`, center, 25, { align: "center" });
        pdf.setDrawColor("#fda4af").line(margin, 31, right, 31);
        y = 39;
    }

    function space(height: number, table = false) {
        if (y + height <= bottom) return;
        pdf.addPage();
        header();
        if (table) tableHeading();
    }

    function tableHeading() {
        pdf.setFillColor("#fff1f2").rect(margin, y - 5, right - margin, 8, "F");
        pdf.setTextColor("#881337").setFont("helvetica", "bold").setFontSize(10);
        pdf.text("Item", margin + 2, y);
        pdf.text("Qty", 125, y, { align: "right" });
        pdf.text("Unit price", 157, y, { align: "right" });
        pdf.text("Amount", right - 2, y, { align: "right" });
        pdf.setTextColor("#111827").setFont("helvetica", "normal");
        y += 8;
    }

    header();
    const orderDate = new Date(receipt.orderDate);
    const formattedDate = Number.isNaN(orderDate.getTime()) ? receipt.orderDate : malaysiaDate.format(orderDate);
    const billToX = 110;
    pdf.setFont("helvetica", "normal").setFontSize(10);
    const receiptNumberLines: string[] = pdf.splitTextToSize(`Receipt Number: ${receiptNumber}`, right - billToX);
    pdf.text(`Date: ${formattedDate}`, margin, y);
    pdf.text(receiptNumberLines, billToX, y);
    y += 9 + (receiptNumberLines.length - 1) * lineHeight;
    pdf.setFont("helvetica", "bold").setTextColor("#881337");
    pdf.text("FROM", margin, y);
    pdf.text("BILL TO", billToX, y);
    pdf.setFont("helvetica", "normal").setTextColor("#374151");
    y += 6;
    const fromLines = [
        "Name: Kembang Petali",
        "Contact: +60123507834",
        ...pdf.splitTextToSize("Address: 312, LORONG 6, TAMAN AROWANA, LENGGENG, NEGERI SEMBILAN", billToX - margin - 8),
        "SSM: AS0524612-M",
    ];
    const billToLines = [
        ...pdf.splitTextToSize(`Name: ${receipt.customer}`, right - billToX),
        ...pdf.splitTextToSize(`Phone Number: ${receipt.phone || "—"}`, right - billToX),
    ];
    for (let index = 0; index < Math.max(fromLines.length, billToLines.length); index++) {
        space(lineHeight);
        pdf.setFontSize(10);
        if (fromLines[index]) pdf.text(fromLines[index], margin, y);
        if (billToLines[index]) pdf.text(billToLines[index], billToX, y);
        y += lineHeight;
    }
    y += 7;
    space(16);
    tableHeading();

    for (const item of receipt.items) {
        pdf.setFontSize(10);
        const lines: string[] = pdf.splitTextToSize(item.name, 99);
        const rowHeight = Math.max(lines.length, 1) * lineHeight + 3;
        space(rowHeight <= 220 ? rowHeight : lineHeight, true);
        pdf.setFontSize(10);
        pdf.text(String(item.quantity), 125, y, { align: "right" });
        pdf.text(formatRM(item.unitPrice), 157, y, { align: "right" });
        pdf.text(formatRM(item.lineTotal), right - 2, y, { align: "right" });
        for (const line of lines.length ? lines : [""]) {
            space(lineHeight, true);
            pdf.setFontSize(10).text(line, margin + 2, y);
            y += lineHeight;
        }
        y += 3;
    }

    const paymentDetails = [
        "Payment Method: Transfer / Cash",
        "Bank Name: CIMB",
        "7618096120",
        "NUR ATHIRAH BINTI NOR RAHMAN",
    ];
    const paymentGap = 14;
    const paymentLineHeight = 4.5;
    space(10 + paymentGap + (paymentDetails.length - 1) * paymentLineHeight);
    y += 3;
    pdf.setDrawColor("#fda4af").line(margin, y, right, y);
    y += 7;
    pdf.setTextColor("#111827").setFont("helvetica", "bold").setFontSize(10);
    pdf.text("Total", 117, y);
    pdf.text(formatRM(receipt.total), right - 2, y, { align: "right" });

    y += paymentGap;
    pdf.setTextColor("#374151").setFont("helvetica", "normal").setFontSize(8.5);
    for (const line of paymentDetails) {
        pdf.text(line, margin, y);
        y += paymentLineHeight;
    }

    const pages = pdf.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
        pdf.setPage(page).setTextColor("#6b7280").setFont("helvetica", "normal").setFontSize(9);
        pdf.text(`${page} / ${pages}`, right, 288, { align: "right" });
    }

    return pdf;
}
