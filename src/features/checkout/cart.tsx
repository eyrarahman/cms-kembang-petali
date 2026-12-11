
"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import type { Product } from "@/features/products/types/product.types";

type Cart = Record<string, number>;
const storageKey = "kembang-petali-cart";
const changeEvent = "kembang-petali-cart-change";
const emptySnapshot = "{}";
let fallback: string | undefined;

function subscribe(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(changeEvent, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(changeEvent, callback);
    };
}

function snapshot() {
    if (fallback !== undefined) return fallback;
    try {
        return localStorage.getItem(storageKey) ?? emptySnapshot;
    } catch {
        return emptySnapshot;
    }
}

function parseCart(raw: string): Cart {
    try {
        return Object.fromEntries(Object.entries(JSON.parse(raw) ?? {}).filter(
            (entry): entry is [string, number] => {
                const [id, quantity] = entry;
                return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) &&
                    typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1 && quantity <= 99;
            }
        ));
    } catch {
        return {};
    }
}

export function useCart() {
    return parseCart(useSyncExternalStore(subscribe, snapshot, () => emptySnapshot));
}

export function updateCart(update: (cart: Cart) => void) {
    const cart = parseCart(snapshot());
    update(cart);
    const value = JSON.stringify(cart);
    try {
        localStorage.setItem(storageKey, value);
        fallback = undefined;
    } catch {
        fallback = value;
    }
    window.dispatchEvent(new Event(changeEvent));
}

export function isOrderable(product: Pick<Product, "status">) {
    return product.status === "available" || product.status === "pre_order";
}

export function CartLink() {
    const cart = useCart();
    const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
    return (
        <Link
            href="/cart"
            aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}
            className="inline-flex items-center gap-1.5 transition hover:underline"
        >
            Cart
            {count > 0 && (
                <span aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-semibold leading-none text-white">
                    {count}
                </span>
            )}
        </Link>
    );
}

export function AddToCartButton({ product }: { product: Pick<Product, "id" | "name" | "status"> }) {
    const cart = useCart();
    if (!isOrderable(product)) return <p className="text-sm font-medium text-gray-600">Sold out</p>;

    const quantity = cart[product.id] ?? 0;
    const full = !quantity && Object.keys(cart).length >= 50;

    function changeQuantity(change: -1 | 1) {
        updateCart((current) => {
            const previous = current[product.id] ?? 0;
            const next = previous + change;
            if (next < 0 || next > 99 || (!previous && Object.keys(current).length >= 50)) return;
            if (next === 0) delete current[product.id];
            else current[product.id] = next;
        });
    }

    return (
        <div role="group" aria-label={`Cart quantity for ${product.name}`} className="flex items-center justify-between gap-1 rounded-full border border-rose-200 bg-rose-50 p-0.5 sm:gap-2">
            <Button
                type="button"
                variant="secondary"
                className="h-9 w-9 shrink-0 !p-0 text-lg leading-none disabled:opacity-40 sm:h-10 sm:w-10"
                aria-label={`Remove one ${product.name} from cart`}
                disabled={quantity === 0}
                onClick={() => changeQuantity(-1)}
            >
                −
            </Button>
            <span role="status" className="text-center text-xs font-medium text-rose-800 sm:text-sm">
                {full ? "Cart is full" : quantity === 0 ? "Add to cart" : `${quantity} in cart`}
            </span>
            <Button
                type="button"
                className="h-9 w-9 shrink-0 !p-0 text-lg leading-none disabled:opacity-40 sm:h-10 sm:w-10"
                aria-label={`Add one ${product.name} to cart`}
                disabled={quantity >= 99 || full}
                onClick={() => changeQuantity(1)}
            >
                +
            </Button>
        </div>
    );
}
