import type { MatchReport } from "./index";

export const figmaLost: MatchReport = {
  categoryId: "phone",
  areaId: "westlands",
  title: "Black Samsung Galaxy A54",
  description: "Black case, small crack on the corner",
  specificPlace: "Westlands",
  locationRadiusM: 500,
  occurredOn: new Date("2026-12-01T00:00:00+03:00"),
  windowStart: 13 * 60,
  windowEnd: 15 * 60,
  brand: "Samsung",
  color: "black",
  distinguishingMarks: "small crack on the corner",
};

export const figmaFound: MatchReport = {
  categoryId: "phone",
  areaId: "westlands",
  title: "A black smartphone",
  description: "Black phone, case cracked",
  specificPlace: "Westlands",
  locationRadiusM: 500,
  occurredOn: new Date("2026-12-01T00:00:00+03:00"),
  windowStart: 14 * 60 + 20,
  windowEnd: 14 * 60 + 20,
  brand: "Samsung",
  color: "black",
  distinguishingMarks: "cracked case",
};
