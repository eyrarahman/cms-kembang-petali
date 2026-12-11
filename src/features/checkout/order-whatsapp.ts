
import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getBusinessSettings } from "@/features/settings/services/settings.service";
import { normalizeWhatsAppPhone } from "./fulfillment";
import { formatRM } from "./format";

type NotificationOrder = {
    customer_name: string;
    whatsapp_phone: string;
    requested_method: "pickup" | "delivery";
    delivery_date: string;
    items: { name: string; quantity: number; unit_price: number }[];
    total: number;
};

function singleLine(value: string) {
    return value.replace(/\s+/g, " ").trim();
}

function itemParts(items: NotificationOrder["items"]) {
    const summary = items.map((item) =>
        `${item.quantity} × ${singleLine(item.name)} at ${formatRM(item.unit_price)} each`
    ).join("; ");
    const parts = [];
    let characters = Array.from(summary);
    while (characters.length > 800) {
        let end = characters.lastIndexOf(" ", 800);
        if (end < 1) end = 800;
        parts.push(characters.slice(0, end).join(""));
        characters = characters.slice(end);
        if (characters[0] === " ") characters.shift();
    }
    parts.push(characters.join(""));
    return parts;
}

export async function notifyBusinessOfCatalogOrder(id: string) {
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const sender = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const version = process.env.WHATSAPP_GRAPH_VERSION;
    const template = process.env.WHATSAPP_ORDER_TEMPLATE;
    const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
    if (![token, sender, version, template].some(Boolean)) return;
    if (!token || !sender || !/^\d+$/.test(sender) || !version || !/^v\d+\.\d+$/.test(version) || !template) {
        throw new Error("Incomplete WhatsApp notification configuration.");
    }
    if (!secretKey?.startsWith("sb_secret_") || secretKey.length === "sb_secret_".length) {
        throw new Error("SUPABASE_SECRET_KEY must be a Supabase secret API key.");
    }

    const settings = await getBusinessSettings();
    const to = normalizeWhatsAppPhone(settings.whatsappNumber ?? "");
    if (!/^[1-9]\d{6,14}$/.test(to)) throw new Error("Missing business WhatsApp recipient.");

    const database = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secretKey, {
        // Skip Supabase Auth entirely for this privileged RPC client.
        accessToken: async () => null,
    });
    const { data: order, error } = await database.rpc("claim_catalog_order_whatsapp", { order_id: id })
        .maybeSingle<NotificationOrder>();
    if (error) throw new Error(`Order notification claim failed (${error.code}).`);
    if (!order) return;

    const parts = itemParts(order.items);
    for (const [index, items] of parts.entries()) {
        const values = [
            singleLine(order.customer_name),
            order.whatsapp_phone,
            order.requested_method === "pickup" ? "Pickup" : "Delivery",
            order.delivery_date,
            parts.length > 1 ? `(${index + 1}/${parts.length}) ${items}` : items,
            formatRM(order.total),
            id,
        ];
        const response = await fetch(`https://graph.facebook.com/${version}/${sender}/messages`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                to,
                type: "template",
                template: {
                    name: template,
                    language: { code: process.env.WHATSAPP_ORDER_TEMPLATE_LANGUAGE || "en_US" },
                    components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }],
                },
            }),
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
            const body: { error?: { code?: number; error_subcode?: number } } | null =
                await response.json().catch(() => null);
            const code = body?.error?.code;
            const subcode = body?.error?.error_subcode;
            const details = [
                `HTTP ${response.status}`,
                Number.isInteger(code) ? `Meta code ${code}` : null,
                Number.isInteger(subcode) ? `subcode ${subcode}` : null,
            ].filter(Boolean).join(", ");
            throw new Error(`WhatsApp rejected the notification (${details}).`);
        }
    }
}
