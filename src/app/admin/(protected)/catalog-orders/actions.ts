
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isTrackingLink } from "@/features/checkout/fulfillment";

function refreshCatalogOrder(id: string) {
    revalidatePath("/admin/catalog-orders");
    revalidatePath(`/admin/catalog-orders/${id}`);
}

export async function reviewCatalogOrder(id: string, decision: FormDataEntryValue | null) {
    if (decision !== "approved" && decision !== "rejected") return { error: "Choose a review decision." };

    const supabase = await createClient();
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin !== true) return { error: "Admin access is required." };

    const { data, error } = await supabase
        .from("catalog_orders")
        .update({ status: decision })
        .eq("id", id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

    if (error) return { error: "Could not save the decision. Try again." };
    refreshCatalogOrder(id);
    return data ? {} : { error: "This request is no longer pending." };
}

export async function saveCatalogOrderDelivery(id: string, form: FormData) {
    const method = form.get("method");
    if (method !== "pickup" && method !== "postage" && method !== "lalamove") {
        return { error: "Choose a delivery type." };
    }

    const value = form.get("tracking");
    const tracking = method !== "pickup" && typeof value === "string" ? value.trim() : "";
    if (tracking && method === "postage" && !/^[A-Za-z0-9][A-Za-z0-9 -]{0,99}$/.test(tracking)) {
        return { error: "Enter a valid airway bill tracking number." };
    }
    if (tracking && method === "lalamove" && !isTrackingLink(tracking)) {
        return { error: "Enter a valid HTTPS tracking link." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("save_catalog_order_delivery", {
        order_id: id,
        method,
        tracking: tracking || null,
    });

    if (error || !data) return { error: "Could not save the delivery details." };
    refreshCatalogOrder(id);
    return { saved: true };
}

export async function recordCatalogOrderPayment(id: string, form: FormData) {
    const status = form.get("status");
    if (status !== "unpaid" && status !== "partial" && status !== "paid") {
        return { error: "Choose a payment status." };
    }

    const amount = form.get("amount");
    const partialAmount = typeof amount === "string" ? Number(amount) : NaN;
    if (status === "partial" && (
        typeof amount !== "string" || !/^(?:[0-9]+(?:\.[0-9]{1,2})?|\.[0-9]{1,2})$/.test(amount)
        || partialAmount <= 0 || !Number.isSafeInteger(Math.round(partialAmount * 100))
    )) {
        return { error: "Enter a positive amount in RM with up to two decimal places." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_catalog_order_payment", {
        order_id: id,
        payment_state: status,
        partial_amount: status === "partial" ? partialAmount : null,
    });

    if (error) return { error: "Could not save the payment. Try again." };
    if (!data) return { error: status === "partial" ? "The amount received must be less than the order total." : "Order could not be found." };
    refreshCatalogOrder(id);
    return { saved: true };
}
