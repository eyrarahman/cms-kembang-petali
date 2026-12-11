
"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import type { Product } from "@/features/products/types/product.types";
import { isOrderable, updateCart, useCart } from "./cart";
import { submitCatalogOrder } from "./actions";
import { formatRM } from "./format";
import { pickupLocation, type RequestedMethod } from "./fulfillment";

type CartProduct = Pick<Product, "id" | "name" | "slug" | "price" | "status">;
type CheckoutResult = { error?: string; id?: string };
const inputClass = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2";
const subscribeToHydration = () => () => {};

export function CartScreen({ products }: { products: CartProduct[] }) {
    const cart = useCart();
    const ready = useSyncExternalStore(subscribeToHydration, () => true, () => false);
    const router = useRouter();
    const [requestedMethod, setRequestedMethod] = useState<RequestedMethod | "">("");
    const attempt = useRef<{ key: string; id: string } | null>(null);
    const productsById = new Map(products.map((product) => [product.id, product]));
    const lines = Object.entries(cart).map(([id, quantity]) => ({
        id, quantity, product: productsById.get(id),
    }));
    const hasUnavailable = lines.some(({ product }) => !product || !isOrderable(product));
    const total = lines.reduce((sum, { product, quantity }) => sum + Math.round((product?.price ?? 0) * 100) * quantity, 0);
    const [result, placeOrder, pending] = useActionState<CheckoutResult, FormData>(async (_previous, form) => {
        if (!lines.length || hasUnavailable) return { error: "Remove unavailable items before placing your order." };
        if (!requestedMethod) return { error: "Choose pickup or delivery." };
        const input = {
            name: String(form.get("name") ?? "").trim(),
            phone: String(form.get("phone") ?? "").trim(),
            deliveryDate: String(form.get("deliveryDate") ?? ""),
            requestedMethod,
            items: lines.map(({ id, quantity, product }) => ({
                product_id: id,
                quantity,
                unit_price: Math.round(product!.price * 100) / 100,
            })),
        };
        const key = JSON.stringify(input);
        if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
        try {
            const response = await submitCatalogOrder({ ...input, id: attempt.current.id });
            if (response.id) {
                updateCart((current) => {
                    for (const { id, quantity } of lines) {
                        const remaining = (current[id] ?? 0) - quantity;
                        if (remaining > 0) current[id] = remaining;
                        else delete current[id];
                    }
                });
            } else {
                router.refresh();
            }
            return response;
        } catch {
            return { error: "Your order could not be submitted. Please try again." };
        }
    }, {});

    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());

    return (
        <main className="min-h-screen bg-rose-50 px-4 py-10 sm:px-6">
            <div className="mx-auto max-w-5xl">
                <Link href="/catalog" className="text-sm font-medium text-rose-700 hover:underline">Back to catalog</Link>
                <h1 className="mt-3 text-3xl font-bold text-gray-900">Your cart</h1>
                {result.id ? (
                    <section role="status" className="mt-6 rounded-2xl border border-rose-100 bg-white p-6">
                        <h2 className="text-xl font-semibold">Order request received</h2>
                        <p className="mt-2">Your order is pending review. Keep this reference for any inquiries.</p>
                        {requestedMethod === "pickup" && <p className="mt-2">Pickup location: {pickupLocation}</p>}
                        <p className="mt-2 break-all font-mono text-sm">{result.id}</p>
                        <Link href="/catalog" className="mt-4 inline-block text-rose-700 hover:underline">Continue shopping</Link>
                    </section>
                ) : !ready ? (
                    <p className="mt-6" role="status">Loading your cart…</p>
                ) : !lines.length ? (
                    <p className="mt-6 text-gray-600">Your cart is empty.</p>
                ) : (
                    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
                        <section aria-label="Order summary" className="rounded-2xl border border-rose-100 bg-white p-5">
                            <h2 className="text-xl font-semibold">Order summary</h2>
                            <ul className="mt-3 divide-y divide-rose-100">
                                {lines.map(({ id, product, quantity }) => (
                                    <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                                        <div className="min-w-0 flex-1">
                                            {product ? <Link className="font-medium hover:underline" href={`/product/${product.slug}`}>{product.name}</Link> : "Unavailable item"}
                                            {product && <p className="text-sm text-gray-600">{formatRM(product.price)} each</p>}
                                            {(!product || !isOrderable(product)) && <p className="text-sm text-rose-700">Remove this item to checkout.</p>}
                                            <button type="button" disabled={pending} aria-label={`Remove ${product?.name ?? "unavailable item"}`} className="text-sm text-rose-700 hover:underline" onClick={() => updateCart((current) => { delete current[id]; })}>Remove</button>
                                        </div>
                                        <label className="text-xs text-gray-600">
                                            Qty
                                            <select
                                                aria-label={`Quantity for ${product?.name ?? "unavailable item"}`}
                                                className="ml-2 rounded border border-gray-300 px-2 py-1"
                                                value={quantity}
                                                disabled={pending}
                                                onChange={(event) => updateCart((current) => { current[id] = Number(event.target.value); })}
                                            >
                                                {Array.from({ length: 99 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
                                            </select>
                                        </label>
                                        {product && <span className="font-semibold">{formatRM(Math.round(product.price * 100) * quantity / 100)}</span>}
                                    </li>
                                ))}
                            </ul>
                            <p className="flex justify-between border-t border-rose-100 pt-4 text-lg font-bold"><span>Items total</span><span>{formatRM(total / 100)}</span></p>
                        </section>

                        <form onSubmit={(event) => {
                            event.preventDefault();
                            if (pending) return;
                            const form = new FormData(event.currentTarget);
                            startTransition(() => placeOrder(form));
                        }} className="space-y-4 rounded-2xl border border-rose-100 bg-white p-5">
                            <h2 className="text-xl font-semibold">Checkout</h2>
                            <p className="text-sm text-gray-600">Submit your order for review. Payment is not collected at checkout.</p>
                            <label className="block text-sm font-medium">Full name<input name="name" required maxLength={100} autoComplete="name" className={inputClass} /></label>
                            <label className="block text-sm font-medium">WhatsApp phone number<input name="phone" type="tel" required maxLength={25} autoComplete="tel" placeholder="+60 12 345 6789" className={inputClass} /></label>
                            <label className="block text-sm font-medium">
                                Fulfillment method
                                <select required value={requestedMethod} disabled={pending} className={inputClass}
                                    onChange={(event) => setRequestedMethod(event.target.value === "pickup" ? "pickup" : event.target.value === "delivery" ? "delivery" : "")}>
                                    <option value="">Choose pickup or delivery</option>
                                    <option value="pickup">Pickup</option>
                                    <option value="delivery">Delivery</option>
                                </select>
                            </label>
                            {requestedMethod === "pickup" && <p className="text-sm text-gray-700">Pickup location: <strong>{pickupLocation}</strong></p>}
                            <label className="block text-sm font-medium">{requestedMethod === "pickup" ? "Pickup date" : "Delivery date"}<input name="deliveryDate" type="date" required min={today} className={inputClass} /></label>
                            {result.error && <p role="alert" className="text-sm text-rose-700">{result.error}</p>}
                            <Button type="submit" className="w-full disabled:opacity-50" disabled={pending || hasUnavailable}>{pending ? "Submitting…" : "Place order request"}</Button>
                        </form>
                    </div>
                )}
            </div>
        </main>
    );
}
