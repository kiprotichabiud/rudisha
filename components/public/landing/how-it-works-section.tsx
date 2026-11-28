import { Pill } from "@/components/brand/pill";

const steps = [
  {
    title: "Report what you lost",
    description:
      "Share the basic details of the item and where you last saw it.",
    time: "07:10",
  },
  {
    title: "A finder reports it",
    description:
      "Someone who found an item adds a report and private questions.",
    time: "07:18",
  },
  {
    title: "Rudisha looks for a match",
    description:
      "Hourly checks compare open reports and suggest possible matches.",
    time: "08:00",
  },
  {
    title: "Prove it belongs to you",
    description:
      "Answer the finder’s private questions. You have up to three attempts.",
    time: "08:12",
  },
  {
    title: "Meet and confirm",
    description:
      "Meet the finder and share your one-time code. They enter it to confirm the handover.",
    time: "09:00",
  },
  {
    title: "Close the case",
    description:
      "Both reports close, and you can leave feedback about the handover.",
    time: "09:15",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-8 px-5 py-24 sm:px-8 lg:px-20 lg:py-32"
    >
      <div className="mx-auto max-w-[1100px]">
        <Pill>HOW IT WORKS</Pill>
        <div className="mt-6 grid gap-5 md:grid-cols-[0.9fr_1.1fr] md:items-end">
          <h2 className="font-display text-4xl leading-[1.02] tracking-[-0.04em] sm:text-5xl">
            From lost to returned in six steps.
          </h2>
          <p className="max-w-[500px] text-[17px] leading-7 text-muted-foreground md:justify-self-end">
            A clear path from your report to a safe, code-sealed handover.
          </p>
        </div>
        <ol className="relative mt-14 grid gap-0 before:absolute before:bottom-8 before:left-[19px] before:top-8 before:w-px before:bg-border md:grid-cols-2 md:gap-x-16 md:before:hidden">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="relative grid grid-cols-[40px_1fr] gap-5 border-b border-border py-6 first:pt-0 last:border-0 md:border-b md:py-7"
            >
              <span
                className={`relative z-10 grid h-10 w-10 place-items-center rounded-full border border-border bg-card font-mono text-xs ${index === steps.length - 1 ? "border-green bg-green text-background" : "text-foreground"}`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                  STEP {String(index + 1).padStart(2, "0")} · {step.time}
                </p>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 max-w-[440px] text-sm leading-6 text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
