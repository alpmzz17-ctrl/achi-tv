import { BrandLogo } from "@/components/brand";

/** Mini App loading screen: the original ACHİ TV logo while the page data loads. */
export default function TgLoading() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4" aria-busy="true">
      <BrandLogo size="xl" className="animate-pulse" priority />
    </div>
  );
}
