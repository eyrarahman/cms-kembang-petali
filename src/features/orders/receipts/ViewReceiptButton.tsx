
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { ReceiptData } from "./receipt-pdf";

export function ViewReceiptButton({ receipt }: { receipt: ReceiptData }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(false);
    const filename = `receipt-${receipt.reference.replace(/[^a-z0-9-]/gi, "-")}.pdf`;

    useEffect(() => {
        if (!previewUrl) return;
        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    async function viewReceipt() {
        setPending(true);
        setError(false);
        try {
            const { createReceiptPdf } = await import("./receipt-pdf");
            const previewDialog = dialog.current;
            if (!previewDialog) return;
            const pdf = createReceiptPdf(receipt);
            previewDialog.showModal();
            setPreviewUrl(URL.createObjectURL(pdf.output("blob")));
        } catch {
            setError(true);
        } finally {
            setPending(false);
        }
    }

    return (
        <div>
            <Button type="button" variant="secondary" onClick={viewReceipt} disabled={pending} className="disabled:opacity-50">
                {pending ? "Generating…" : "View receipt"}
            </Button>
            {error && <p role="alert" className="mt-2 text-sm text-rose-700">The receipt preview could not open. Try again.</p>}
            <dialog
                ref={dialog}
                aria-labelledby={titleId}
                onClose={() => setPreviewUrl(null)}
                className="fixed inset-0 m-auto w-[min(95vw,64rem)] max-w-none overflow-hidden rounded-2xl bg-white p-0 shadow-lg backdrop:bg-gray-900/60"
            >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 px-4 py-3">
                    <h2 id={titleId} className="font-semibold text-gray-900">Receipt preview</h2>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                        {previewUrl && (
                            <>
                                <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-rose-700 hover:underline">Open PDF</a>
                                <a href={previewUrl} download={filename} className="rounded-full bg-rose-600 px-4 py-2 font-medium text-white hover:bg-rose-700">Download</a>
                            </>
                        )}
                        <button type="button" onClick={() => dialog.current?.close()} className="rounded-full border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50">Close</button>
                    </div>
                </div>
                {previewUrl && (
                    <iframe title="Order receipt PDF" src={`${previewUrl}#toolbar=0`} className="block h-[75dvh] w-full bg-gray-100" />
                )}
            </dialog>
        </div>
    );
}
