import { cn } from "@/lib/utils";

export function StageProgress({
  stage,
  stageName,
  className,
}: {
  stage: number;
  stageName: string;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-[6px] min-w-0 flex-1 rounded-full",
              index < stage ? "bg-primary" : "bg-border",
            )}
          />
        ))}
      </div>
      <p className="mt-2 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
        Stage {stage} / 6 · {stageName}
      </p>
    </div>
  );
}
