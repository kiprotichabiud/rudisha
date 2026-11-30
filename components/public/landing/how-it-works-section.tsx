import { Pill } from "@/components/brand/pill";

const steps = [
  {
    title: "Report lost",
    description:
      "Tell us what, where and when. Share details only the owner would know.",
    time: "07:10",
  },
  {
    title: "Report found",
    description:
      "Post what you found. Private details stay hidden and you set the secret questions.",
    time: "11:30",
  },
  {
    title: "Potential match",
    description:
      "We compare reports every hour and alert both people when the score is high.",
    time: "14:52",
  },
  {
    title: "Ownership verification",
    description:
      "The owner answers the finder’s private questions. The finder reviews the answers.",
    time: "15:10",
  },
  {
    title: "Handover",
    description:
      "Meet the finder and share your one-time code. They enter it to confirm the handover.",
    time: "17:00",
  },
  {
    title: "Closure",
    description:
      "Both reports close, and you can leave feedback about the handover.",
    time: "17:15",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-8 bg-accent px-5 py-20 sm:px-8 lg:px-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1280px] gap-12 md:grid-cols-[0.9fr_1.1fr] md:gap-16 lg:gap-20">
        <div className="max-w-[560px]">
          <Pill>HOW IT WORKS</Pill>
          <h2 className="mt-6 font-display text-[clamp(3rem,5.3vw,4.75rem)] leading-[0.96] tracking-[-0.04em]">
            From lost to
            <br className="hidden md:block" />{" "}
            <span className="text-rust">returned</span> in
            <br className="hidden md:block" /> six steps.
          </h2>
          <p className="mt-6 max-w-[440px] text-[17px] leading-7 text-muted-foreground">
            Every case follows the same calm path, so you always know what
            happens next and who is waiting on whom.
          </p>
        </div>
        <ol className="relative grid gap-5 before:absolute before:bottom-3 before:left-[6px] before:top-3 before:w-px before:bg-border md:gap-6">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="relative grid grid-cols-[14px_1fr] gap-4"
            >
              <span
                className={`relative z-10 mt-0.5 grid h-[14px] w-[14px] place-items-center rounded-full border border-primary font-mono text-[8px] leading-none ${index < 3 ? "bg-primary text-primary-foreground" : "bg-accent text-primary"}`}
              >
                {index + 1}
              </span>
              <div>
                <p className="font-mono text-[10px] tracking-[0.1em] text-rust uppercase">
                  STEP {String(index + 1).padStart(2, "0")} · {step.time}
                </p>
                <h3 className="mt-1 font-display text-xl leading-tight">
                  {step.title}
                </h3>
                <p className="mt-1 max-w-[520px] text-sm leading-5 text-muted-foreground">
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
