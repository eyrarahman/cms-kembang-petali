
"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatRM } from "@/features/checkout/format";
import { recordCatalogOrderPayment } from "./actions";

const paymentLabels = {
    unpaid: "No payment yet",
    partial: "Partially paid",
    paid: "Fully paid",
} as const;

export type PaymentStatus = keyof typeof paymentLabels;

type PaymentFormProps = {
    id: string;
    total: number;
    savedStatus: PaymentStatus;
    savedAmount: number;
};

const fieldClass = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2";

export function PaymentForm({ id, total, savedStatus, savedAmount }: PaymentFormProps) {
    const [status, setStatus] = useState(savedStatus);
    const [amount, setAmount] = useState(savedStatus === "partial" ? savedAmount.toFixed(2) : "");
    const [state, save, pending] = useActionState<{ error?: string; saved?: boolean }, FormData>(
        (_state, form) => recordCatalogOrderPayment(id, form),
        {}
    );
    const unchanged = status === savedStatus && (status !== "partial" || Number(amount) === savedAmount);

    return (
        <form className="mt-5 space-y-3 border-t border-rose-100 pt-4" onSubmit={(event) => {
            event.preventDefault();
            if (pending || unchanged) return;
            const form = new FormData(event.currentTarget);
            startTransition(() => save(form));
        }}>
            <h3 className="font-semibold">Payment</h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-gray-600">Recorded status</dt><dd>{paymentLabels[savedStatus]}</dd></div>
                <div><dt className="text-gray-600">Amount paid</dt><dd>{formatRM(savedAmount)}</dd></div>
                <div><dt className="text-gray-600">Balance due</dt><dd>{formatRM(total - savedAmount)}</dd></div>
            </dl>
            <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                    Payment status
                    <select name="status" value={status} className={fieldClass} onChange={(event) => {
                        setStatus(event.target.value as PaymentStatus);
                    }}>
                        <option value="unpaid">{paymentLabels.unpaid}</option>
                        <option value="partial" disabled={total <= 0.01}>{paymentLabels.partial}</option>
                        <option value="paid">{paymentLabels.paid}</option>
                    </select>
                </label>
                {status === "partial" && (
                    <label className="block text-sm font-medium">
                        Total received so far (RM)
                        <input name="amount" type="number" min="0.01" max={(total - 0.01).toFixed(2)}
                            step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)}
                            className={fieldClass} />
                    </label>
                )}
            </fieldset>
            <Button type="submit" disabled={pending || unchanged} variant="secondary" className="disabled:opacity-50">
                {pending ? "Saving…" : "Save payment"}
            </Button>
            {state.error && !unchanged && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
            {state.saved && unchanged && <p role="status" className="text-sm text-gray-600">Payment saved.</p>}
        </form>
    );
}
