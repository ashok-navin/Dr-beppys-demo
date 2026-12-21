"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sparkles,
  ShoppingCart,
  ShieldCheck,
  Truck,
  Leaf,
  Droplet,
  FlaskConical,
  Flame,
  Heart,
  Award,
} from "lucide-react";
import type { SpotlightProductData } from "@/lib/spotlight-store";
import { useCart } from "@/context/CartContext";
import { m } from "motion/react";
import { DURATION, EASE, staggerDelay } from "@/lib/motion";

interface SignatureProductSectionProps {
  initialData?: SpotlightProductData;
}

export const SignatureProductSection: React.FC<SignatureProductSectionProps> = ({
  initialData,
}) => {
  const data = initialData;
  const { addToCart, openCart } = useCart();

  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (!data?.variants || data.variants.length === 0) return 0;
    const popularIdx = data.variants.findIndex((v) => v.isPopular);
    return popularIdx > -1 ? popularIdx : 0;
  });

  const [quantity, setQuantity] = useState<number>(1);
  const [isAdding, setIsAdding] = useState<boolean>(false);

  if (!data || !data.enabled) return null;

  // The spotlight sells a real catalogue product: id, prices and stock come from that product (resolved on the
  // server). Without an available linked product there is no price and no Add to Cart, only "View in shop".
  const product = data.linkedProduct || null;
  const variants = product ? data.variants || [] : [];
  const selectedVariant = variants[selectedIndex] || variants[0] || null;
  const stock = typeof product?.stock === "number" ? product.stock : undefined;
  const outOfStock = Boolean(product) && (product?.inStock === false || (stock !== undefined && stock <= 0));
  const canPurchase = Boolean(product && selectedVariant && Number(selectedVariant.price) > 0 && !outOfStock);
  const maxQty = stock !== undefined ? Math.max(1, stock) : 50;
  const shopHref = product ? `/product/${encodeURIComponent(product.slug)}` : "/shop";

  const handleAddToCart = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!product || !selectedVariant) return;
    setIsAdding(true);
    // The real product (real id); the cart and checkout re-price it on the server
    addToCart(product, Math.min(quantity, maxQty), selectedVariant.size, e);

    setTimeout(() => {
      setIsAdding(false);
      openCart();
    }, 350);
  };

  const renderIcon = (iconName?: string) => {
    switch (iconName?.toLowerCase()) {
      case "drop":
      case "droplet":
        return <Droplet className="w-3.5 h-3.5" />;
      case "flask":
        return <FlaskConical className="w-3.5 h-3.5" />;
      case "flame":
        return <Flame className="w-3.5 h-3.5" />;
      case "heart":
        return <Heart className="w-3.5 h-3.5" />;
      case "award":
        return <Award className="w-3.5 h-3.5" />;
      case "sparkles":
        return <Sparkles className="w-3.5 h-3.5" />;
      case "leaf":
      default:
        return <Leaf className="w-3.5 h-3.5" />;
    }
  };

  return (
    <section className="relative w-full bg-[#FAF8F4] py-14 sm:py-20 border-b border-[#E8E1D3]">
      {/* Center timeline milestone node (desktop lg+) */}
      <div
        aria-hidden="true"
        className="hidden lg:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-5 h-5 rounded-full bg-[#B81D24] border-2 border-[#FAF8F4] ring-4 ring-[#B81D24]/20 shadow-sm items-center justify-center"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#FAF8F4]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center">
          {/* Left Side: Content & Purchase Options */}
          <div className="lg:col-span-6 flex flex-col justify-center text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF7EA] text-[#9E7B1B] text-xs font-accent uppercase mb-3 border border-[#C59B27]/35 self-start">
              <Sparkles className="w-3 h-3 text-[#B81D24]" />
              <span>{data.badge || "SIGNATURE PRODUCT"}</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E1916] tracking-tight leading-[1.15] mb-3">
              {data.title}
            </h2>

            <p className="text-[#66584E] text-sm sm:text-base leading-relaxed mb-5">
              {data.description}
            </p>

            {data.features && data.features.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-6">
                {data.features.map((feat, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E8E1D3] text-[#1E1916] text-xs font-semibold shadow-2xs"
                  >
                    <m.div
                      aria-hidden="true"
                      className="w-5 h-5 rounded-full bg-[#FBF7EA] text-[#9E7B1B] flex items-center justify-center shrink-0"
                      initial={{ opacity: 0, scale: 0.6 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true, amount: 0.8 }}
                      transition={{ duration: DURATION.base, ease: EASE.entrance, delay: 0.1 + staggerDelay(idx) * 2 }}
                    >
                      {renderIcon(feat.icon)}
                    </m.div>
                    <span>{feat.title}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Purchase Card */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-card border border-[#E8E1D3]">
              {variants.length > 0 && (
                <p className="block text-xs font-bold text-[#66584E] uppercase tracking-wider mb-3">
                  {variants.length > 1 ? "Choose an option" : "Available Option"}
                </p>
              )}

              <div className="grid grid-cols-1 gap-2 mb-4">
                {variants.map((v, i) => {
                  const isSelected = selectedIndex === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedIndex(i)}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-between py-3 px-4 rounded-xl border text-left transition-colors duration-fast cursor-pointer ${
                        isSelected
                          ? "border-2 border-[#B81D24] bg-[#FDF2F2]/60 text-[#1E1916] font-semibold shadow-2xs"
                          : "border-[#E8E1D3] bg-[#FAF8F4] text-[#66584E] hover:border-[#C59B27]"
                      }`}
                    >
                      <span className="text-xs font-bold">{v.size}</span>
                      <div className="flex items-baseline gap-2">
                        <span className="font-sans tabular-nums text-lg font-bold text-[#B81D24]">
                          ₹{v.price}
                        </span>
                        {v.mrp && v.mrp > v.price && (
                          <span className="text-xs text-[#66584E] line-through">₹{v.mrp}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {outOfStock && (
                <p role="status" className="mb-2 text-sm font-semibold text-[#B81D24]">
                  Currently out of stock
                </p>
              )}
              {!canPurchase ? (
                <Link
                  href={shopHref}
                  className="mb-4 flex h-12 w-full items-center justify-center rounded-xl bg-[#1E1916] px-4 text-sm font-semibold text-white transition-colors duration-fast hover:bg-black"
                >
                  View in shop
                </Link>
              ) : (
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center justify-between border border-[#E8E1D3] rounded-xl bg-[#FAF8F4] px-0.5 h-12 w-[128px] shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-11 h-11 flex items-center justify-center text-[#66584E] hover:text-[#B81D24] rounded-lg text-lg font-bold cursor-pointer transition-colors duration-fast"
                      aria-label="Decrease quantity"
                    >
                      &minus;
                    </button>
                    <span aria-live="polite" className="font-bold text-[#1E1916] text-sm">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      disabled={quantity >= maxQty}
                      className="w-11 h-11 flex items-center justify-center text-[#66584E] hover:text-[#B81D24] rounded-lg text-lg font-bold cursor-pointer transition-colors duration-fast"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isAdding}
                    className="flex-1 h-12 rounded-xl bg-[#B81D24] hover:bg-[#96141A] active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 px-4 shadow-md transition-[transform,background-color] duration-fast ease-standard cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    <span>{isAdding ? "Adding..." : "Add to Cart"}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-3.5 border-t border-[#F4F0E7] text-xs text-[#66584E]">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#2E6B34]" />
                  <span>{data.trustBadges?.securePackagingText || "Careful Packaging"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#9E7B1B]" />
                  <span>{data.trustBadges?.freshDeliveryText || "Pan-India Dispatch"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Product Image with rotating crimson & gold outer border */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full aspect-[4/3] rounded-2xl sm:rounded-3xl p-[4px] overflow-hidden shadow-card-hover group">
              <div
                aria-hidden="true"
                className="border-spin pointer-events-none absolute left-1/2 top-1/2 w-[160%] aspect-square -translate-x-1/2 -translate-y-1/2"
                style={{
                  background:
                    "conic-gradient(from 0deg, #B81D24 0deg, #C59B27 95deg, #FAF8F4 200deg, #C59B27 310deg, #B81D24 344deg, #FFE699 354deg, #FFFFFF 358deg, #B81D24 360deg)",
                }}
              />

              <div className="relative z-10 w-full h-full rounded-[13px] sm:rounded-[21px] bg-[#FAF8F4] overflow-hidden">
                <Image
                  src={data.image}
                  alt={data.title}
                  fill
                  className="object-cover object-center transition-transform duration-slow ease-standard [@media(hover:hover)]:group-hover:scale-105"
                  sizes="(min-width: 1024px) 560px, 100vw"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
