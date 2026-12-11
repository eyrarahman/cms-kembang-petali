
import { Navbar } from "@/components/layout/Navbar";
import { CartScreen } from "@/features/checkout/CartScreen";
import { getProducts } from "@/features/products/services/product.service";
import { getBusinessSettings } from "@/features/settings/services/settings.service";

export default async function CartPage() {
    const [products, settings] = await Promise.all([getProducts(), getBusinessSettings()]);
    return (
        <>
            <Navbar businessName={settings.businessName} />
            <CartScreen products={products.map(({ id, name, slug, status, price }) => ({ id, name, slug, status, price }))} />
        </>
    );
}
