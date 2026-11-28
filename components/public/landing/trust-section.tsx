import { VerifyPhoneMock } from "@/components/public/landing/phone-mock";

const trustItems = [
  {
    title: "Public reports keep details private",
    description:
      "People see only a general item title, category, area and day.",
  },
  {
    title: "Matches are suggestions",
    description:
      "Hourly checks help find likely pairs. A match is never a guarantee.",
  },
  {
    title: "The finder reviews the answers",
    description:
      "Only the finder checks whether the private answers prove ownership.",
  },
  {
    title: "A one-time code confirms handover",
    description:
      "The owner shares a code in person; the finder enters it to close the case.",
  },
];

export function TrustSection() {
  return (
    <section className="bg-green px-5 py-24 text-background sm:px-8 lg:px-20 lg:py-32">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="font-mono text-xs tracking-[0.1em] text-mint uppercase">
            (03) HOW VERIFICATION WORKS
          </p>
          <h2 className="mt-5 max-w-[640px] font-display text-4xl leading-[1.02] tracking-[-0.04em] sm:text-5xl">
            A thoughtful return, with privacy built in.
          </h2>
          <ol className="mt-9 space-y-6">
            {trustItems.map((item, index) => (
              <li
                key={item.title}
                className="grid grid-cols-[36px_1fr] gap-4 border-b border-background/20 pb-5 last:border-0"
              >
                <span className="font-mono text-xs text-mint">
                  0{index + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 max-w-[500px] text-sm leading-6 text-background/75">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-panel bg-deep p-5 sm:p-8">
          <VerifyPhoneMock />
        </div>
      </div>
    </section>
  );
}
