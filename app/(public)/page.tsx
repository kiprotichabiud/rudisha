import { ClosingCtaSection } from "@/components/public/landing/closing-cta-section";
import { LandingFaqSection } from "@/components/public/landing/faq-section";
import { HeroSection } from "@/components/public/landing/hero-section";
import { HowItWorksSection } from "@/components/public/landing/how-it-works-section";
import { TrustSection } from "@/components/public/landing/trust-section";

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <HowItWorksSection />
      <TrustSection />
      <ClosingCtaSection />
      <LandingFaqSection />
    </main>
  );
}
