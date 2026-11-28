import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { FaqSection } from "@/components/public/faq/faq-section";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export default function FaqPage() {
  return (
    <main className="px-5 pb-24 sm:px-8 lg:px-20">
      <section className="mx-auto max-w-[1200px] pb-12 pt-10 lg:pb-16 lg:pt-16">
        <Pill>FAQ</Pill>
        <h1 className="mt-6 max-w-[800px] font-display text-5xl leading-[0.98] tracking-[-0.05em] sm:text-7xl">
          Good questions.
          <br />
          <span className="text-rust">Calm answers.</span>
        </h1>
        <p className="mt-5 max-w-[600px] text-lg leading-7 text-muted-foreground">
          Everything about reporting, matching and handing things back, in plain
          words.
        </p>
      </section>
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
        <FaqSection />
        <aside className="h-fit rounded-panel bg-paper p-7 lg:sticky lg:top-8">
          <p className="font-mono text-xs tracking-[0.1em] text-muted-foreground">
            (05) STILL STUCK?
          </p>
          <h2 className="mt-4 font-display text-3xl leading-tight tracking-[-0.035em]">
            Can’t find it here? Ask a real person.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Our Nairobi team replies within a working day.
          </p>
          {supportEmail ? (
            <AppButton asChild arrow className="mt-6">
              <a href={`mailto:${supportEmail}`}>Contact support</a>
            </AppButton>
          ) : (
            <AppButton className="mt-6" arrow disabled>
              Contact support
            </AppButton>
          )}
        </aside>
      </div>
    </main>
  );
}
