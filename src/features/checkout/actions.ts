
"use server";

import { createClient } from "@/lib/supabase/server";
import { normalizeWhatsAppPhone, type RequestedMethod } from "./fulfillment";
import { notifyBusinessOfCatalogOrder } from "./order-whatsapp";

export async function submitCatalogOrder(input: {
    id: string;
    name: string;
    phone: string;
    deliveryDate: string;
    requestedMethod: RequestedMethod;
    items: { product_id: string; quantity: number; unit_price: number }[];
}) {
    const phone = normalizeWhatsAppPhone(input.phone);
    if (!/^\+?[0-9][0-9 ()-]{6,24}$/.test(input.phone) || !/^[1-9][0-9]{6,14}$/.test(phone)) {
        return { error: "Enter a valid WhatsApp number, including the country code for numbers outside Malaysia." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("submit_catalog_order", {
        order_id: input.id,
        customer_name: input.name,
        whatsapp_phone: `+${phone}`,
        delivery_date: input.deliveryDate,
        requested_method: input.requestedMethod,
        requested_items: input.items,
    });

    if (error) {
        if (error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42P01") {
            console.error("Catalog checkout database setup is incomplete.", error.code);
            return { error: "Online checkout is temporarily unavailable. Your cart is saved." };
        }
        if (error.code !== "P0001") console.error("Catalog checkout failed.", error.code);
        return { error: error.code === "P0001" ? error.message : "Your order could not be submitted. Please try again." };
    }

    const orderId = data as string;
    try {
        await notifyBusinessOfCatalogOrder(orderId);
    } catch (error) {
        console.error("Catalog order saved but WhatsApp notification failed.", orderId, error instanceof Error ? error.message : "Unknown error");
    }
    return { id: orderId };
}
