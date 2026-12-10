interface OneTimeCodeDisplayProps {
  code: string;
}

export function OneTimeCodeDisplay({ code }: OneTimeCodeDisplayProps) {
  const spokenCode = code.split("").join(" ");

  return (
    <div
      role="img"
      aria-label={`Your one-time code, ${spokenCode}`}
      className="flex w-full justify-between gap-1.5 sm:justify-start sm:gap-2"
    >
      {code.split("").map((digit, index) => (
        <span
          key={`${index}-${digit}`}
          aria-hidden="true"
          className="grid aspect-[0.83] min-w-0 flex-1 place-items-center rounded-[16px] border border-border bg-background font-display text-[clamp(30px,7vw,53px)] leading-none text-foreground sm:h-[92px] sm:w-[76px] sm:flex-none sm:rounded-[20px]"
        >
          {digit}
        </span>
      ))}
    </div>
  );
}
