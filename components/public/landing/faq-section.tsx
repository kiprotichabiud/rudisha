import { Pill } from "@/components/brand/pill";
import { FaqSection } from "@/components/public/faq/faq-section";

export function LandingFaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-8 px-5 py-24 sm:px-8 lg:px-20 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <Pill>FAQ</Pill>
        <h2 className="mt-6 max-w-[800px] font-display text-4xl leading-[0.98] tracking-[-0.05em] sm:text-6xl">
          Good questions.
          <br />
          <span className="text-rust">Calm answers.</span>
        </h2>
        <p className="mt-5 max-w-[600px] text-lg leading-7 text-muted-foreground">
          Everything about reporting, matching and handing things back, in plain
          words.
        </p>
        <div className="mt-10">
          <FaqSection />
        </div>
      </div>
    </section>
  );
}
