import { Product } from "../types/product.types";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import Image from "next/image";
import { AddToCartButton } from "@/features/checkout/cart";

type ProductCardProps = {
    product: Product;
    compactOnMobile?: boolean;
};

export function ProductCard({
    product,
    compactOnMobile = false,
}: ProductCardProps) {
    return (
        <article className={`overflow-hidden border border-rose-100 bg-white shadow-sm ${compactOnMobile ? "rounded-lg sm:rounded-2xl" : "rounded-2xl"}`}>
            <Link
                href={`/product/${product.slug}`}
                className="block"
                aria-label={`View ${product.name}`}
            >
                <div className="relative aspect-square overflow-hidden bg-rose-100">
                    {product.mainImage ? (
                        <Image
                            src={product.mainImage.url}
                            alt={
                                product.mainImage.altText ??
                                product.name
                            }
                            fill
                            sizes={compactOnMobile
                                ? "(min-width: 1280px) 410px, (min-width: 1024px) 33vw, 50vw"
                                : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"}
                            className="object-cover transition-transform duration-300 hover:scale-[1.02]"
                        />
                    ) : (
                        <div className="flex h-full items-center justify-center">
                            <span className={`text-center text-rose-400 ${compactOnMobile ? "text-xs sm:text-sm" : "text-sm"}`}>
                                No image
                            </span>
                        </div>
                    )}
                </div>
            </Link>

            <div className={compactOnMobile ? "p-1.5 sm:p-5" : "p-5"}>
                <h3 className={`font-semibold text-gray-900 ${compactOnMobile ? "text-xs leading-tight [overflow-wrap:anywhere] sm:text-lg sm:leading-normal" : "text-lg"}`}>
                    {product.name}
                </h3>

                {product.description && (
                    <p className={`mt-2 text-sm leading-6 text-gray-600 ${compactOnMobile ? "hidden sm:block" : ""}`}>
                        {product.description}
                    </p>
                )}

                <div className={compactOnMobile ? "mt-1 sm:mt-5 sm:flex sm:items-center sm:justify-between" : "mt-5 flex items-center justify-between"}>
                    <p className={`font-bold text-rose-500 ${compactOnMobile ? "text-xs leading-tight [overflow-wrap:anywhere] sm:text-lg sm:leading-normal" : "text-lg"}`}>
                        RM {product.price.toFixed(2)}
                    </p>

                    <Link
                        href={`/product/${product.slug}`}
                        className={compactOnMobile ? "hidden sm:inline-block" : undefined}
                    >
                        <Button variant="secondary">
                            View
                        </Button>
                    </Link>
                </div>
                <div className="mt-2 sm:mt-4">
                    <AddToCartButton product={{ id: product.id, name: product.name, status: product.status }} />
                </div>
            </div>
        </article>
    );
}
