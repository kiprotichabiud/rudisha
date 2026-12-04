import { band } from "@/lib/matching";

const NAIROBI_TIME_ZONE = "Africa/Nairobi";

export type MatchScreenStatus =
  | "SUGGESTED"
  | "DISMISSED"
  | "VERIFYING"
  | "VERIFIED"
  | "REJECTED"
  | "CLOSED"
  | "EXPIRED";

export type MatchScreenState =
  "actionable" | "expired" | "dismissed" | "claimed" | "inProgress";

export type MatchVerdict = "MATCH" | "CLOSE" | "DIFFERENT";
export type VerdictChipVariant = "success" | "highlight" | "different" | "dark";

function dateKey(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) =>
    Number(parts.find((entry) => entry.type === type)?.value);

  return Date.UTC(part("year"), part("month") - 1, part("day"));
}

function dateLabel(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: NAIROBI_TIME_ZONE,
  }).format(date);
}

function minuteLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function expiryLabel(now: Date, expiresAt: Date): string {
  if (expiresAt.getTime() < now.getTime()) return "Expired";

  const days = (dateKey(expiresAt) - dateKey(now)) / 86_400_000;
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  return `Expires in ${days} days`;
}

export function suggestedLabel(suggestedAt: Date): string {
  const weekday = dateLabel(suggestedAt, { weekday: "short" });
  const day = dateLabel(suggestedAt, { day: "numeric" });
  const month = dateLabel(suggestedAt, { month: "short" });
  const time = dateLabel(suggestedAt, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  return `Suggested ${weekday} ${day} ${month} · ${time}`;
}

export function ownWhenLabel(
  date: Date,
  windowStart: number | null,
  windowEnd: number | null,
): string {
  const day = dateLabel(date, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  if (windowStart === null || windowEnd === null) return day;
  return `${day} · ${minuteLabel(windowStart)}–${minuteLabel(windowEnd)}`;
}

export function foundWhenLabel(date: Date): string {
  return dateLabel(date, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

const ASK_NOUNS: Record<string, string> = {
  phone: "phone",
  wallet: "wallet",
  keys: "keys",
  bag: "bag",
  clothing: "item",
  jewellery: "jewellery",
};

export function askNoun(categorySlug: string): string {
  const noun = ASK_NOUNS[categorySlug.toLocaleLowerCase("en")];
  return noun ? `Is this your ${noun}?` : "Is this yours?";
}

export function partBar(score: number, max: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(0, (score / max) * 100));
}

export function verdictChip(verdict: MatchVerdict | "LOCKED"): {
  variant: VerdictChipVariant;
  label: string;
} {
  switch (verdict) {
    case "MATCH":
      return { variant: "success", label: "MATCH" };
    case "CLOSE":
      return { variant: "highlight", label: "CLOSE" };
    case "DIFFERENT":
      return { variant: "different", label: "DIFFERENT" };
    case "LOCKED":
      return { variant: "dark", label: "LOCKED" };
  }
}

export function matchScreenState(
  match: { status: MatchScreenStatus; expiresAt: Date },
  now: Date,
): MatchScreenState {
  switch (match.status) {
    case "SUGGESTED":
      return match.expiresAt.getTime() < now.getTime()
        ? "expired"
        : "actionable";
    case "DISMISSED":
      return "dismissed";
    case "VERIFYING":
      return "claimed";
    case "VERIFIED":
    case "REJECTED":
    case "CLOSED":
    case "EXPIRED":
      return "inProgress";
  }
}

export function bandLabel(score: number): string | null {
  return band(score);
}
