import { Chip } from "@/components/brand/chip";

interface ReportPreviewProps {
  categoryName?: string;
  title?: string | null;
  areaName?: string;
  occurredOn?: Date | string | null;
  locationRadiusM?: number | null;
  isPhone?: boolean;
}

export function ReportPreview({
  categoryName,
  title,
  areaName,
  occurredOn,
  locationRadiusM = 500,
  isPhone = false,
}: ReportPreviewProps) {
  const date = occurredOn ? new Date(occurredOn) : null;
  const day =
    date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Nairobi",
          day: "2-digit",
          month: "short",
        })
          .format(date)
          .toUpperCase()
      : "DAY MON";
  const radius =
    locationRadiusM && locationRadiusM >= 1000
      ? `${locationRadiusM / 1000} KM`
      : `${locationRadiusM ?? 500} M`;

  return (
    <section
      aria-label="Live report preview"
      className="rounded-panel bg-card p-[26px]"
    >
      <p className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
        LIVE PREVIEW · WHAT FINDERS SEE
      </p>
      <div className="relative mt-5 grid h-[170px] place-items-center rounded-card bg-accent">
        <span className="font-display text-5xl text-rust">
          {categoryName ? categoryName.slice(0, 2) : "—"}
        </span>
        <span className="absolute bottom-3 right-3 rounded-full bg-card px-3 py-1 font-mono text-[9px] tracking-[0.08em] text-foreground uppercase">
          PHOTO STAYS PRIVATE
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Chip>LOST</Chip>
        <Chip variant="highlight">SUGGESTED MATCHES: 0</Chip>
      </div>
      <h2 className="mt-4 font-display text-3xl leading-tight">
        {title?.trim() || "Your item"}
      </h2>
      <p className="mt-3 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
        {areaName || "AREA"} · WITHIN {radius} · {day}
      </p>
      <div className="mt-5 rounded-card bg-paper px-4 py-3 text-sm text-muted-foreground">
        <span aria-hidden="true">🔒 </span>
        {isPhone
          ? "Colour of case, lock screen and IMEI stay hidden."
          : "Your private details stay hidden from finders."}
      </div>
    </section>
  );
}
