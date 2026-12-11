
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatRM } from "@/features/checkout/format";
import { deliveryLabels } from "@/features/checkout/fulfillment";

const statuses = { pending: "Pending", approved: "Approved", rejected: "Rejected" };
const payments = { unpaid: "Unpaid", partial: "Partially paid", paid: "Fully paid" };
const methods = { ...deliveryLabels, delivery: "Delivery" };
const filters = [
    { name: "status", label: "Status", options: statuses },
    { name: "payment", label: "Payment", options: payments },
    { name: "method", label: "Fulfilment", options: methods },
];
const pageSize = 20;
const field = "rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm";
const cell = "px-5 py-4";
const badge = "inline-block whitespace-nowrap rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Kuala_Lumpur" });

export default async function CatalogOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const params = await searchParams;
    const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
    const selected = new URLSearchParams(q ? { q } : {});
    for (const { name, options } of filters) {
        const value = params[name];
        if (typeof value === "string" && Object.hasOwn(options, value)) selected.set(name, value);
    }

    const page = typeof params.page === "string" ? Number(params.page) : 1;
    const currentPage = Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page : 1;
    const start = (currentPage - 1) * pageSize;
    const supabase = await createClient();
    let query = supabase.from("catalog_orders")
        .select("id, created_at, customer_name, whatsapp_phone, delivery_date, requested_method, delivery_method, total, status, payment_status, amount_paid", { count: "exact" });

    if (q) {
        const escaped = q.replace(/[\\"]/g, "\\$&").replace(/[\r\n]/g, " ");
        const conditions = [`customer_name.ilike."*${escaped}*"`, `whatsapp_phone.ilike."*${escaped}*"`];
        if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(q)) conditions.push(`id.eq.${q}`);
        query = query.or(conditions.join(","));
    }
    const status = selected.get("status");
    const payment = selected.get("payment");
    const method = selected.get("method");
    if (status) query = query.eq("status", status);
    if (payment) query = query.eq("payment_status", payment);
    if (method === "delivery") query = query.eq("requested_method", method);
    else if (method) query = query.eq("delivery_method", method);

    const { data, error, count } = await query
        .order("created_at", { ascending: false }).order("id").range(start, start + pageSize - 1);

    const pageLink = (number: number) => {
        const next = new URLSearchParams(selected);
        next.set("page", String(number));
        return `/admin/catalog-orders?${next}`;
    };
    const loadError = error && error.code !== "PGRST103";
    const missingSchema = error && ["PGRST204", "PGRST205", "42P01", "42703"].includes(error.code);
    if (loadError) console.error("Could not load catalog orders.", error.code);

    return (
        <main className="px-4 pb-12 pt-20 sm:px-8 md:pt-12 lg:px-12">
            <div className="mx-auto max-w-7xl">
                <h1 className="text-4xl font-bold text-gray-900">Catalog Orders</h1>
                <p className="mt-3 text-gray-600">Review checkout requests and manage fulfilment and payments.</p>

                <form action="/admin/catalog-orders" className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_repeat(4,auto)]">
                    <input type="search" name="q" aria-label="Search orders" placeholder="Search reference, customer or phone" maxLength={100} defaultValue={q} className={field} />
                    {filters.map(({ name, label, options }) => (
                        <select key={name} name={name} aria-label={label} defaultValue={selected.get(name) ?? ""} className={field}>
                            <option value="">All {label.toLowerCase()}</option>
                            {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                        </select>
                    ))}
                    <button className="rounded-xl bg-rose-600 px-5 py-3 text-sm font-medium text-white hover:bg-rose-700">Filter</button>
                </form>

                {loadError ? (
                    <p role="alert" className="mt-6 rounded-2xl border border-rose-100 bg-white p-5 text-rose-800">
                        {missingSchema
                            ? "The catalog order database is missing required tables or fields. Apply the checkout, fulfillment, and payment migrations in Supabase."
                            : "Catalog orders could not be loaded. Refresh the page to try again."}
                    </p>
                ) : (
                    <div className="mt-6 overflow-x-auto rounded-2xl border border-rose-100 bg-white">
                        <table className="w-full min-w-[48rem] text-sm">
                            <thead className="border-b border-gray-100 bg-gray-50 text-left text-gray-600">
                                <tr>
                                    {["Order", "Customer", "Fulfilment", "Total", "Payment", "Status", "Action"].map((heading) => (
                                        <th key={heading} scope="col" className={`${cell} font-medium ${heading === "Action" ? "text-right" : ""}`}>{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-900">
                                {data?.map((order) => (
                                    <tr key={order.id} className="hover:bg-rose-50/40">
                                        <th scope="row" className={`${cell} text-left font-normal`}>
                                            <span className="font-mono font-semibold" title={order.id}>{order.id.slice(0, 8)}…</span>
                                            <div className="mt-1 text-xs text-gray-500">Created {date.format(new Date(order.created_at))}</div>
                                        </th>
                                        <td className={cell}>
                                            <div className="font-medium">{order.customer_name}</div>
                                            <div className="mt-1 text-gray-500">{order.whatsapp_phone}</div>
                                        </td>
                                        <td className={cell}>
                                            <div className="whitespace-nowrap font-medium">{date.format(new Date(`${order.delivery_date}T00:00:00+08:00`))}</div>
                                            <div className="mt-1 text-gray-500">{methods[(order.delivery_method ?? order.requested_method) as keyof typeof methods] ?? "Unspecified"}</div>
                                        </td>
                                        <td className={`${cell} whitespace-nowrap`}>
                                            <div className="font-semibold">{formatRM(order.total)}</div>
                                            <div className="mt-1 text-xs text-gray-500">Balance {formatRM(order.total - order.amount_paid)}</div>
                                        </td>
                                        <td className={cell}><span className={badge}>{payments[order.payment_status as keyof typeof payments]}</span></td>
                                        <td className={cell}><span className={badge}>{statuses[order.status as keyof typeof statuses]}</span></td>
                                        <td className={`${cell} text-right`}>
                                            <Link href={`/admin/catalog-orders/${order.id}`} aria-label={`View order for ${order.customer_name}, reference ${order.id}`} className="font-medium text-rose-700 hover:underline">View</Link>
                                        </td>
                                    </tr>
                                ))}
                                {!data?.length && <tr><td colSpan={7} className="px-5 py-10 text-center text-gray-600">No catalog orders found on this page.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                )}
                {!loadError && (currentPage > 1 || (count ?? 0) > start + pageSize) && (
                    <nav aria-label="Order pages" className="mt-5 flex gap-4 text-sm font-medium text-rose-700">
                        {currentPage > 1 && <Link href={pageLink(currentPage - 1)}>Previous page</Link>}
                        {(count ?? 0) > start + pageSize && <Link href={pageLink(currentPage + 1)}>Next page</Link>}
                    </nav>
                )}
            </div>
        </main>
    );
}
