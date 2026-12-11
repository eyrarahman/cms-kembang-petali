
"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
    deliveryLabels,
    isTrackingLink,
    normalizeWhatsAppPhone,
    type DeliveryMethod,
} from "@/features/checkout/fulfillment";
import { createWhatsappUrl } from "@/features/settings/utils/whatsapp.utils";
import { saveCatalogOrderDelivery } from "./actions";

type DeliveryFormProps = {
    id: string;
    customerName: string;
    phone: string;
    savedMethod: DeliveryMethod | null;
    savedTracking: string | null;
};

const fieldClass = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2";

export function DeliveryForm({ id, customerName, phone, savedMethod, savedTracking }: DeliveryFormProps) {
    const [method, setMethod] = useState<DeliveryMethod | "">(savedMethod ?? "");
    const [tracking, setTracking] = useState(savedTracking ?? "");
    const [state, save, pending] = useActionState<{ error?: string; saved?: boolean }, FormData>(
        (_state, form) => saveCatalogOrderDelivery(id, form),
        {}
    );

    const saved = method === savedMethod && tracking.trim() === (savedTracking ?? "");
    const phoneNumber = normalizeWhatsAppPhone(phone);
    const trackingMessage = savedTracking && (
        savedMethod === "postage" ? `Airway bill tracking number: ${savedTracking}` :
        savedMethod === "lalamove" && isTrackingLink(savedTracking) ? `Lalamove tracking link: ${savedTracking}` : null
    );
    const whatsappUrl = saved && trackingMessage && /^[1-9][0-9]{6,14}$/.test(phoneNumber)
        ? createWhatsappUrl(phoneNumber, `Hi ${customerName}, here are the delivery details for your Kembang Petali order.\n\nOrder reference: ${id}\n${trackingMessage}`)
        : null;

    return (
        <form
            className="mt-5 space-y-3 border-t border-rose-100 pt-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (pending) return;
                const form = new FormData(event.currentTarget);
                startTransition(() => save(form));
            }}
        >
            <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                    Delivery type
                    <select name="method" required value={method} className={fieldClass} onChange={(event) => {
                        const selected = event.target.value as DeliveryMethod | "";
                        setMethod(selected);
                        setTracking(selected === savedMethod ? savedTracking ?? "" : "");
                    }}>
                        <option value="">Choose a delivery type</option>
                        {Object.entries(deliveryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
                {method === "postage" && (
                    <label className="block text-sm font-medium">
                        Airway bill tracking number
                        <input name="tracking" value={tracking} onChange={(event) => setTracking(event.target.value)} maxLength={100} className={fieldClass} />
                    </label>
                )}
                {method === "lalamove" && (
                    <label className="block text-sm font-medium">
                        Lalamove tracking link
                        <input name="tracking" type="url" value={tracking} onChange={(event) => setTracking(event.target.value)} maxLength={2048} placeholder="https://" className={fieldClass} />
                    </label>
                )}
            </fieldset>
            <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={pending || !method || saved} className="disabled:opacity-50">
                    {pending ? "Saving…" : "Save delivery details"}
                </Button>
                {whatsappUrl && !pending && (
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="rounded-full border border-gray-300 px-6 py-3 font-medium text-gray-700 hover:bg-gray-50">
                        Open WhatsApp draft
                    </a>
                )}
            </div>
            {state.error && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
            {state.saved && saved && <p role="status" className="text-sm text-gray-600">Delivery details saved.</p>}
        </form>
    );
}
