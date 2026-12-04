import { SYNONYMS } from "./synonyms";

export const ALGO_VERSION = "v1";
export type Verdict = "MATCH" | "CLOSE" | "DIFFERENT";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "was",
  "and",
  "or",
  "with",
  "on",
  "at",
  "in",
  "my",
  "ya",
  "wa",
  "na",
  "ni",
  "kwa",
  "la",
]);

export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((word) => word && !STOP_WORDS.has(word))
    .map((word) => SYNONYMS[word] ?? word)
    .join(" ");
}

function trigrams(value: string): string[] {
  const normalized = normalizeText(value).replace(/\s+/g, " ");
  if (normalized.length < 3) return normalized.length ? [normalized] : [];
  return Array.from({ length: normalized.length - 2 }, (_, index) =>
    normalized.slice(index, index + 3),
  );
}

export function similarity(first: string, second: string): number {
  const a = trigrams(first);
  const b = trigrams(second);
  if (!a.length || !b.length) return 0;
  const counts = new Map<string, number>();
  for (const gram of a) counts.set(gram, (counts.get(gram) ?? 0) + 1);
  let overlap = 0;
  for (const gram of b) {
    const count = counts.get(gram) ?? 0;
    if (count > 0) {
      overlap++;
      counts.set(gram, count - 1);
    }
  }
  return (2 * overlap) / (a.length + b.length);
}

export interface MatchReport {
  categoryId: string;
  areaId: string;
  title: string | null;
  description?: string | null;
  specificPlace?: string | null;
  locationRadiusM: number;
  occurredOn: Date;
  windowStart: number | null;
  windowEnd: number | null;
  brand?: string | null;
  color?: string | null;
  distinguishingMarks?: string | null;
}

export interface ScoreBreakdown {
  category: Verdict;
  area: Verdict;
  when: Verdict;
  description: Verdict;
  subScores: {
    place: number;
    precision: number;
    time: number;
    brand: number;
    color: number;
    marks: number;
  };
}

export interface MatchScore {
  eligible: boolean;
  score: number;
  scoreLocation: number;
  scoreText: number;
  scoreAttributes: number;
  band: string | null;
  breakdown: ScoreBreakdown;
}

function interval(report: MatchReport): [number, number] {
  const startMinute = report.windowStart ?? 0;
  const endMinute = report.windowEnd ?? 1439;
  const start = new Date(report.occurredOn);
  start.setHours(0, 0, 0, 0);
  start.setMinutes(startMinute);
  const end = new Date(report.occurredOn);
  end.setHours(0, 0, 0, 0);
  end.setMinutes(endMinute);
  return [start.getTime(), end.getTime()];
}

function timeScore(
  lost: MatchReport,
  found: MatchReport,
): { score: number; eligible: boolean; verdict: Verdict } {
  const [lostStart, lostEnd] = interval(lost);
  const [foundStart, foundEnd] = interval(found);
  let gapMs = 0;
  let score = 0;
  if (foundStart <= lostEnd && foundEnd >= lostStart) score = 12;
  else if (foundStart > lostEnd) {
    gapMs = foundStart - lostEnd;
    const hours = gapMs / 3_600_000;
    const days = hours / 24;
    if (hours <= 3) score = 9;
    else if (hours <= 24) score = 6;
    else if (days <= 7) score = 3;
    else if (days <= 30) score = 1;
    else return { score: 0, eligible: false, verdict: "DIFFERENT" };
  } else {
    gapMs = lostStart - foundEnd;
    if (gapMs <= 2 * 3_600_000) score = 4;
    else return { score: 0, eligible: false, verdict: "DIFFERENT" };
  }
  const hours = gapMs / 3_600_000;
  return {
    score,
    eligible: true,
    verdict:
      score === 12 || hours <= 3
        ? "MATCH"
        : hours <= 24
          ? "CLOSE"
          : "DIFFERENT",
  };
}

function attributeScore(first?: string | null, second?: string | null): number {
  if (!first || !second) return 3;
  const a = normalizeText(first);
  const b = normalizeText(second);
  return a === b ||
    new RegExp(
      `(?:^|\\s)${a.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}(?:$|\\s)`,
    ).test(b) ||
    new RegExp(
      `(?:^|\\s)${b.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}(?:$|\\s)`,
    ).test(a)
    ? 6
    : 0;
}

export function band(score: number): string | null {
  if (score >= 85) return "Very likely";
  if (score >= 70) return "Likely";
  if (score >= 60) return "Possible";
  return null;
}

export function scorePair(lost: MatchReport, found: MatchReport): MatchScore {
  if (lost.categoryId !== found.categoryId || lost.areaId !== found.areaId) {
    return {
      eligible: false,
      score: 0,
      scoreLocation: 0,
      scoreText: 0,
      scoreAttributes: 0,
      band: null,
      breakdown: {
        category: lost.categoryId === found.categoryId ? "MATCH" : "DIFFERENT",
        area: lost.areaId === found.areaId ? "MATCH" : "DIFFERENT",
        when: "DIFFERENT",
        description: "DIFFERENT",
        subScores: {
          place: 0,
          precision: 0,
          time: 0,
          brand: 0,
          color: 0,
          marks: 0,
        },
      },
    };
  }
  const time = timeScore(lost, found);
  const place =
    lost.specificPlace && found.specificPlace
      ? Math.round(6 * similarity(lost.specificPlace, found.specificPlace))
      : 0;
  const precision =
    Math.max(lost.locationRadiusM, found.locationRadiusM) <= 500
      ? 4
      : Math.max(lost.locationRadiusM, found.locationRadiusM) <= 1000
        ? 2
        : 0;
  const scoreLocation = 20 + place + precision;
  const descSimilarity = similarity(
    `${lost.title ?? ""} ${lost.description ?? ""}`,
    `${found.title ?? ""} ${found.description ?? ""}`,
  );
  const scoreText = Math.round(40 * descSimilarity);
  const brand = attributeScore(lost.brand, found.brand);
  const color = attributeScore(lost.color, found.color);
  const marks =
    lost.distinguishingMarks && found.distinguishingMarks
      ? Math.round(
          6 * similarity(lost.distinguishingMarks, found.distinguishingMarks),
        )
      : 3;
  const scoreAttributes = time.score + brand + color + marks;
  const score = scoreLocation + scoreText + scoreAttributes;
  return {
    eligible: time.eligible,
    score,
    scoreLocation,
    scoreText,
    scoreAttributes,
    band: band(score),
    breakdown: {
      category: "MATCH",
      area: "MATCH",
      when: time.verdict,
      description:
        descSimilarity >= 0.6
          ? "MATCH"
          : descSimilarity >= 0.3
            ? "CLOSE"
            : "DIFFERENT",
      subScores: { place, precision, time: time.score, brand, color, marks },
    },
  };
}

export function makeReference(
  categorySlug: string,
  random: () => number,
): string {
  const prefix = categorySlug
    .replace(/[^a-z]/gi, "")
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, "X");
  return `${prefix}-${Math.floor(random() * 10_000)
    .toString()
    .padStart(4, "0")}`;
}
