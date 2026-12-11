
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatRM } from "@/features/checkout/format";
import { pickupLocation, type DeliveryMethod, type RequestedMethod } from "@/features/checkout/fulfillment";
import { ViewReceiptButton } from "@/features/orders/receipts/ViewReceiptButton";
import { DeliveryForm } from "../DeliveryForm";
import { PaymentForm, type PaymentStatus } from "../PaymentForm";
import { ReviewButtons } from "../ReviewButtons";

type CatalogOrder = {
    id: string;
    created_at: string;
    customer_name: string;
    whatsapp_phone: string;
    delivery_date: string;
    requested_method: RequestedMethod | null;
    delivery_method: DeliveryMethod | null;
    tracking_value: string | null;
    items: { name: string; code: string | null; quantity: number; unit_price: number }[];
    total: number;
    payment_status: PaymentStatus;
    amount_paid: number;
    status: "pending" | "approved" | "rejected";
};

const statusLabel = { pending: "Pending", approved: "Approved", rejected: "Rejected" };

export default async function CatalogOrderPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();

    const supabase = await createClient();
    const { data: order, error } = await supabase
        .from("catalog_orders")
        .select("id, created_at, customer_name, whatsapp_phone, delivery_date, requested_method, delivery_method, tracking_value, items, total, status, payment_status, amount_paid")
        .eq("id", id)
        .maybeSingle<CatalogOrder>();

    if (error) throw new Error("Could not load the catalog order.");
    if (!order) notFound();

    return (
        <main className="mx-auto max-w-5xl space-y-5 px-4 pb-8 pt-20 sm:px-8 md:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link href="/admin/catalog-orders" className="text-sm font-medium text-rose-700 hover:underline">Back to catalog orders</Link>
                <ViewReceiptButton receipt={{
                    reference: order.id,
                    orderDate: order.created_at,
                    customer: order.customer_name,
                    phone: order.whatsapp_phone,
                    items: order.items.map((item) => ({
                        name: item.name,
                        quantity: item.quantity,
                        unitPrice: item.unit_price,
                        lineTotal: Math.round(item.unit_price * 100) * item.quantity / 100,
                    })),
                    total: order.total,
                }} />
            </div>
            <article className="rounded-2xl border border-rose-100 bg-white p-5">
                <header className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-semibold">{order.customer_name}</h2>
                    <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-medium text-rose-800">{statusLabel[order.status]}</span>
                </header>
                <p className="mt-1 break-all font-mono text-xs text-gray-600">{order.id}</p>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-gray-600">WhatsApp</dt><dd>{order.whatsapp_phone}</dd></div>
                    <div><dt className="text-gray-600">Requested {order.requested_method === "pickup" ? "pickup" : "delivery"} date</dt><dd>{order.delivery_date}</dd></div>
                    <div><dt className="text-gray-600">Customer requested</dt><dd>{order.requested_method === "pickup" ? `Pickup at ${pickupLocation}` : order.requested_method === "delivery" ? "Delivery" : "Unspecified"}</dd></div>
                </dl>
                <ul className="mt-4 divide-y divide-rose-100 border-y border-rose-100">
                    {order.items.map((item, index) => (
                        <li key={index} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                            <span>{item.name}{item.code && ` (${item.code})`}</span>
                            <span>{item.quantity} × {formatRM(item.unit_price)}</span>
                        </li>
                    ))}
                </ul>
                <p className="mt-3 text-right font-bold">Total {formatRM(order.total)}</p>
                {order.status === "pending" && <ReviewButtons id={order.id} />}
                <PaymentForm id={order.id} total={order.total} savedStatus={order.payment_status} savedAmount={order.amount_paid} />
                <DeliveryForm
                    id={order.id}
                    customerName={order.customer_name}
                    phone={order.whatsapp_phone}
                    savedMethod={order.delivery_method}
                    savedTracking={order.tracking_value}
                />
            </article>
        </main>
    );
}
