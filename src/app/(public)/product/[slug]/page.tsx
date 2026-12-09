import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { ProductDetailScreen } from "@/features/products/components/ProductDetailScreen";
import { getProductBySlug } from "@/features/products/services/product.service";

type ProductPageProps = {
    params: Promise<{
        slug: string;
    }>;
};

const getProduct = cache(getProductBySlug);

function getProductUrl(slug: string) {
    return `https://kembangpetali.my/product/${encodeURIComponent(slug)}`;
}

export async function generateMetadata({
    params,
}: ProductPageProps): Promise<Metadata> {
    const { slug } = await params;
    const product = await getProduct(slug);

    if (!product) {
        return {};
    }

    const image = product.mainImage ?? product.images[0];
    const url = getProductUrl(product.slug);

    return {
        title: product.name,
        openGraph: {
            type: "website",
            title: product.name,
            description: product.description || `RM ${product.price.toFixed(2)}`,
            url,
            images: image ? [{
                url: new URL(image.url, url).href,
                alt: image.altText ?? product.name,
            }] : undefined,
        },
    };
}

export default async function ProductPage({
    params,
}: ProductPageProps) {
    const { slug } = await params;

    const product = await getProduct(slug);

    if (!product) {
        notFound();
    }

    return (
        <ProductDetailScreen
            product={product}
            productUrl={getProductUrl(product.slug)}
        />
    );
}
