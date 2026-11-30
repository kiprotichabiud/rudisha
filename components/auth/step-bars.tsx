interface StepBarsProps {
  currentStep: number;
  label?: string;
}

export function StepBars({
  currentStep,
  label = "Sign-up progress",
}: StepBarsProps) {
  return (
    <div
      className="flex gap-2"
      role="img"
      aria-label={`${label}, step ${currentStep} of 3`}
    >
      {Array.from({ length: 3 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`h-1.5 w-14 rounded-full ${index < currentStep ? "bg-primary" : "bg-border"}`}
        />
      ))}
    </div>
  );
}
