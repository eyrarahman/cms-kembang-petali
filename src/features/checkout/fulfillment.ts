
export const pickupLocation = "Taman Arowana, Lenggeng";

export const deliveryLabels = {
    pickup: "Pickup",
    postage: "Postage",
    lalamove: "Lalamove",
} as const;

export type DeliveryMethod = keyof typeof deliveryLabels;
export type RequestedMethod = "pickup" | "delivery";

export function normalizeWhatsAppPhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("00")) return digits.slice(2);
    return digits.startsWith("0") ? `60${digits.slice(1)}` : digits;
}

export function isTrackingLink(value: string) {
    if (value.length > 2048 || /\s/.test(value) || !value.startsWith("https://")) return false;
    try {
        const url = new URL(value);
        return Boolean(url.hostname && !url.username && !url.password);
    } catch {
        return false;
    }
}
