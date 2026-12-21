import React from "react";
import { getActiveHeroSlides, getApprovedReviewsFromDb, getCategoriesFromDb, getProductsFromDb, getSiteImagesFromDb, getSpotlightProductFromDb } from "@/lib/catalog-cache";
import { isLive } from "@/lib/hero-slide-rules";
import { HeroSlider } from "@/components/home/HeroSlider";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { HeroBanner } from "@/components/home/HeroBanner";
import { IntroOfferStrip } from "@/components/home/IntroOfferStrip";
import { countProductsByCategory } from "@/lib/category-tree";
import { ShopByCategory } from "@/components/home/ShopByCategory";
import { BrandPromise } from "@/components/home/BrandPromise";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { LifestyleBanner } from "@/components/home/LifestyleBanner";
import { Footer } from "@/components/home/Footer";
import { CommunityBanner } from "@/components/home/CommunityBanner";
import { SignatureProductSection } from "@/components/home/SignatureProductSection";
import { EditorialStoryFlow } from "@/components/home/EditorialStoryFlow";
import { ReviewsSection } from "@/components/home/ReviewsSection";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [allCategories, spotlightData, initialReviews, siteImages, heroSlides, publishedProducts] = await Promise.all([
    getCategoriesFromDb(),
    getSpotlightProductFromDb(),
    getApprovedReviewsFromDb(),
    getSiteImagesFromDb(),
    getActiveHeroSlides().catch(() => []),
    getProductsFromDb("published"),
  ]);
  // Schedules are applied here (not in the cache), so a slide starts and ends on time
  const liveSlides = heroSlides.filter((s) => isLive(s));

  const publishedCategories = allCategories.filter(
    (c) => c.status !== "Unpublished" && c.status !== "Archived"
  );

  const productCounts = countProductsByCategory(publishedCategories, publishedProducts);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1 flex flex-col">
      {liveSlides.length > 0 ? (
        <HeroSlider slides={liveSlides} />
      ) : (
        <HeroBanner
          desktopImage={siteImages.home_hero_desktop}
          mobileImage1={siteImages.home_hero_mobile_1}
          mobileImage2={siteImages.home_hero_mobile_2}
          mobileImage3={siteImages.home_hero_mobile_3}
        />
      )}
      <IntroOfferStrip />
      <FeaturedProducts />
      <ShopByCategory initialCategories={publishedCategories} productCounts={productCounts} />
      <EditorialStoryFlow>
        <SignatureProductSection initialData={spotlightData} />
        <BrandPromise imageSrc={siteImages.home_brand_promise} />
        <LifestyleBanner imageSrc={siteImages.home_lifestyle_family} />
      </EditorialStoryFlow>
      <ReviewsSection initialReviews={initialReviews} />
      <CommunityBanner bgImage={siteImages.home_community_bg} />
      </main>
      <Footer />
    </div>
  );
}
