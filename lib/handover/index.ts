import { timingSafeEqual } from "node:crypto";

export type HandoverRole = "owner" | "finder";

export type HandoverScreenState =
  | "ownerCode"
  | "ownerLocked"
  | "ownerExpired"
  | "finderEntry"
  | "finderLocked"
  | "finderExpired"
  | "completed"
  | "notFound";

export type HandoverRecord = {
  status: "PENDING" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  failedEntries: number;
  codeExpiresAt: Date;
};

export type HandoverMatch = {
  status:
    | "SUGGESTED"
    | "DISMISSED"
    | "VERIFYING"
    | "VERIFIED"
    | "REJECTED"
    | "CLOSED"
    | "EXPIRED";
};

export function generateCode(randomInt: (min: number, max: number) => number) {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function normaliseCode(input: string): string | null {
  const normalized = input.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(normalized) ? normalized : null;
}

export function codesMatch(first: string, second: string): boolean {
  const firstBytes = Buffer.alloc(6);
  const secondBytes = Buffer.alloc(6);
  const firstEncoded = Buffer.from(first, "utf8");
  const secondEncoded = Buffer.from(second, "utf8");
  firstEncoded.copy(firstBytes, 0, 0, 6);
  secondEncoded.copy(secondBytes, 0, 0, 6);

  const equal = timingSafeEqual(firstBytes, secondBytes);
  const firstIsCode = /^\d{6}$/.test(first);
  const secondIsCode = /^\d{6}$/.test(second);
  return equal && firstIsCode && secondIsCode;
}

export function expiryCountdown(now: Date, expiresAt: Date): string {
  const remainingMs = expiresAt.getTime() - now.getTime();
  if (remainingMs <= 0) return "expired";

  const remainingMinutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(remainingMinutes / 60);
  const minutes = remainingMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function handoverScreenState(
  role: HandoverRole,
  handover: HandoverRecord | null,
  match: HandoverMatch | null,
  now: Date,
): HandoverScreenState {
  if (
    !handover ||
    !match ||
    (match.status !== "VERIFIED" && match.status !== "CLOSED")
  ) {
    return "notFound";
  }

  if (handover.status === "COMPLETED") return "completed";
  if (handover.status === "CANCELLED") return "notFound";

  if (
    handover.status === "EXPIRED" ||
    handover.codeExpiresAt.getTime() <= now.getTime()
  ) {
    return role === "owner" ? "ownerExpired" : "finderExpired";
  }

  if (handover.failedEntries >= 5) {
    return role === "owner" ? "ownerLocked" : "finderLocked";
  }

  return role === "owner" ? "ownerCode" : "finderEntry";
}

export function triesLeft(failedEntries: number): number {
  return Math.max(0, 5 - Math.max(0, failedEntries));
}

export function canRegenerate(regenerations: number): boolean {
  return regenerations < 3;
}
