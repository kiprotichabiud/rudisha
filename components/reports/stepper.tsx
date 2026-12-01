interface StepperProps {
  type: "LOST" | "FOUND";
  currentStep: number;
}

export function Stepper({ type, currentStep }: StepperProps) {
  const labels =
    type === "FOUND"
      ? ["Item", "Where & when", "Private questions", "Review"]
      : ["Item", "Where & when", "Private details", "Review"];

  return (
    <>
      <p className="mb-7 text-center font-mono text-xs tracking-[0.12em] text-muted-foreground uppercase lg:hidden">
        Step {currentStep} of 4 · {labels[currentStep - 1]}
      </p>
      <nav aria-label="Report steps" className="mb-10 hidden lg:block">
        <ol className="flex items-start">
          {labels.map((label, index) => {
            const number = index + 1;
            const completed = number < currentStep;
            const current = number === currentStep;
            return (
              <li
                key={label}
                className="flex flex-1 items-start last:flex-none"
              >
                <div className="flex min-w-0 flex-col items-center">
                  <span
                    aria-current={current ? "step" : undefined}
                    className={`grid size-8 place-items-center rounded-full border font-mono text-xs ${completed ? "border-primary bg-primary text-primary-foreground" : current ? "border-foreground bg-foreground text-background" : "border-border bg-transparent text-muted-foreground"}`}
                  >
                    {completed ? "✓" : number}
                  </span>
                  <span
                    className={`mt-2 whitespace-nowrap text-xs ${current ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                  >
                    {label}
                  </span>
                </div>
                {number < labels.length ? (
                  <span
                    aria-hidden="true"
                    className={`mx-3 mt-4 h-0.5 flex-1 ${completed ? "bg-primary" : "bg-border"}`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
