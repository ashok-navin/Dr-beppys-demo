"use client";

import React, { useEffect, useRef, useState } from "react";

interface EditorialStoryFlowProps {
  children: React.ReactNode;
}

/**
 * Wraps the 3 editorial homepage sections (Signature Craftsmanship, Craft & Materials, Retail & Export)
 * with a continuous center vertical line on desktop that fills with brand crimson (#B81D24) as the user scrolls.
 */
export const EditorialStoryFlow: React.FC<EditorialStoryFlowProps> = ({ children }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportAnchor = window.innerHeight * 0.55;
      const raw = (viewportAnchor - rect.top) / Math.max(1, rect.height);
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      {/* Center vertical track (desktop lg+) */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] z-20"
      >
        {/* Base neutral track */}
        <div className="absolute inset-0 rounded-full bg-[#C59B27]/25" />
        {/* Scroll-driven crimson fill */}
        <div
          className="absolute inset-x-0 top-0 h-full rounded-full bg-gradient-to-b from-[#B81D24] via-[#B81D24] to-[#C59B27] origin-top will-change-transform transition-transform duration-75 ease-out"
          style={{ transform: `scaleY(${progress})` }}
        />
      </div>

      {children}
    </div>
  );
};
