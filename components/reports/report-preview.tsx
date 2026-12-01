import { Chip } from "@/components/brand/chip";

interface ReportPreviewProps {
  type: "LOST" | "FOUND";
  categoryName?: string;
  title?: string | null;
  areaName?: string;
  occurredOn?: Date | string | null;
  locationRadiusM?: number | null;
  isPhone?: boolean;
}

export function ReportPreview({
  type,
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
      {type === "FOUND" ? (
        <FoundPreview
          categoryName={categoryName}
          title={title}
          areaName={areaName}
          day={day}
          isPhone={isPhone}
        />
      ) : (
        <LostPreview
          categoryName={categoryName}
          title={title}
          areaName={areaName}
          day={day}
          radius={radius}
          isPhone={isPhone}
        />
      )}
    </section>
  );
}

function LostPreview({
  categoryName,
  title,
  areaName,
  day,
  radius,
  isPhone,
}: {
  categoryName?: string;
  title?: string | null;
  areaName?: string;
  day: string;
  radius: string;
  isPhone: boolean;
}) {
  return (
    <>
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
    </>
  );
}

function FoundPreview({
  categoryName,
  title,
  areaName,
  day,
  isPhone,
}: {
  categoryName?: string;
  title?: string | null;
  areaName?: string;
  day: string;
  isPhone: boolean;
}) {
  const lockedRows = [
    "Model and colour",
    isPhone ? "Lock screen" : "Contents or markings",
    "Marks and damage",
    "Chat with you",
  ];

  return (
    <>
      <p className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
        PUBLIC LISTING · WHAT EVERYONE SEES
      </p>
      <div className="relative mt-5 grid h-[170px] place-items-center rounded-card bg-mint">
        <span className="font-display text-5xl text-green">
          {categoryName ? categoryName.slice(0, 2).toUpperCase() : "—"}
        </span>
        <span className="absolute bottom-3 right-3 rounded-full bg-card px-3 py-1 font-mono text-[9px] tracking-[0.08em] text-foreground uppercase">
          PHOTO HIDDEN
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Chip>FOUND</Chip>
        {categoryName ? <Chip variant="highlight">{categoryName}</Chip> : null}
      </div>
      <h2 className="mt-4 font-display text-3xl leading-tight">
        {title?.trim() || "Your find"}
      </h2>
      <p className="mt-3 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
        {areaName || "AREA"} · {day}
      </p>
      <ul className="mt-5 grid gap-2">
        {lockedRows.map((label) => (
          <li
            key={label}
            className="flex min-h-11 items-center gap-3 rounded-[14px] bg-paper px-3 py-2 text-sm text-muted-foreground"
          >
            <span className="min-w-0 flex-1">{label}</span>
            <span
              aria-hidden="true"
              className="h-2 w-10 shrink-0 rounded-full bg-secondary"
            />
            <span aria-label="Hidden from the public">🔒</span>
          </li>
        ))}
      </ul>
    </>
  );
}
