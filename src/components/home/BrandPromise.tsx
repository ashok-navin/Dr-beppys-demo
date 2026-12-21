import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Leaf, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { ScrollReveal } from "@/components/common/ScrollReveal";

const PILLARS = [
  {
    icon: Leaf,
    title: "Pure Neem Wood",
    detail: "Crafted from genuine neem wood across our Daily Eco Essentials range.",
  },
  {
    icon: Sparkles,
    title: "Exquisite Bamboo",
    detail: "Smoothly finished bamboo designed for deep combing and oil application.",
  },
  {
    icon: ShieldCheck,
    title: "Honest Presentation",
    detail: "Clear introductory offers and transparent material-led product details.",
  },
];

interface BrandPromiseProps {
  imageSrc?: string;
}

export const BrandPromise: React.FC<BrandPromiseProps> = ({ imageSrc }) => {
  const bannerImage = imageSrc || "/images/drbeepys/brand-story-banner.jpg";

  return (
    <section className="relative w-full overflow-hidden bg-[#FAF8F4] border-b border-[#E8E1D3]">
      {/* Center timeline milestone node (desktop lg+) */}
      <div
        aria-hidden="true"
        className="hidden lg:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-5 h-5 rounded-full bg-[#B81D24] border-2 border-[#FAF8F4] ring-4 ring-[#B81D24]/20 shadow-sm items-center justify-center"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#FAF8F4]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center">
          {/* Left Side: Framed Craftsmanship Showcase Image (opposite side from Section 1) */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="relative w-full aspect-[4/3] rounded-2xl sm:rounded-3xl p-[4px] overflow-hidden shadow-card-hover group">
              <div
                aria-hidden="true"
                className="border-spin pointer-events-none absolute left-1/2 top-1/2 w-[160%] aspect-square -translate-x-1/2 -translate-y-1/2"
                style={{
                  background:
                    "conic-gradient(from 120deg, #B81D24 0deg, #C59B27 95deg, #FAF8F4 200deg, #C59B27 310deg, #B81D24 344deg, #FFE699 354deg, #FFFFFF 358deg, #B81D24 360deg)",
                }}
              />
              <div className="relative z-10 w-full h-full rounded-[13px] sm:rounded-[21px] overflow-hidden bg-white">
                <Image
                  data-parallax="0.06"
                  src={bannerImage}
                  alt="Dr Beppy's Material Craftsmanship"
                  fill
                  className="object-cover object-center transition-transform duration-slow ease-standard [@media(hover:hover)]:group-hover:scale-105"
                  sizes="(min-width: 1024px) 560px, 100vw"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-[#1E1916]/85 via-[#1E1916]/40 to-transparent">
                  <p className="text-xs font-accent uppercase text-[#E8D399]">
                    Pure Neem &amp; Bamboo
                  </p>
                  <p className="text-xs sm:text-sm text-[#FAF8F4]/90 mt-0.5">
                    Handcrafted everyday essentials with honest natural finishes.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Copy & Pillars */}
          <div className="lg:col-span-6 order-1 lg:order-2 text-left">
            <ScrollReveal>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF7EA] border border-[#C59B27]/35 text-[#9E7B1B] text-xs font-accent uppercase mb-4">
                <Leaf className="w-3.5 h-3.5 text-[#2E6B34]" />
                <span>Craft &amp; Materials</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E1916] tracking-tight mb-4 leading-[1.14]">
                Natural Materials.{" "}
                <span className="text-[#B81D24]">Intentional Craft.</span>
              </h2>
            </ScrollReveal>

            <p className="text-sm sm:text-base text-[#66584E] leading-relaxed max-w-xl mb-8">
              From daily eco hair care essentials crafted in neem wood and bamboo to herbal
              oils, oudh, wooden crafts, and home incense — every collection is curated for
              everyday reliability.
            </p>

            <div data-reveal-stagger className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-8">
              {PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-white border border-[#E8E1D3] p-4 shadow-2xs hover:border-[#C59B27] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#FDF2F2] border border-[#B81D24]/15 text-[#B81D24] flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-serif text-sm font-bold text-[#1E1916]">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-[#66584E] mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                );
              })}
            </div>

            <Link
              href="/about"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B81D24] hover:bg-[#96141A] text-white text-xs sm:text-sm font-bold transition-colors shadow-sm group"
            >
              <span>Read the Dr Beppy&apos;s Story</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
