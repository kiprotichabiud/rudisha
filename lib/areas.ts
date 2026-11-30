export interface Area {
  id: string;
  label: string;
}

export const AREAS: Area[] = [
  { id: "westlands", label: "Westlands" },
  { id: "cbd", label: "CBD" },
  { id: "kilimani", label: "Kilimani" },
  { id: "kasarani", label: "Kasarani" },
  { id: "karen", label: "Karen" },
  { id: "eastleigh", label: "Eastleigh" },
  { id: "ngong-rd", label: "Ngong Rd" },
  { id: "south-b", label: "South B" },
];

const areaIds = new Set(AREAS.map((area) => area.id));

export function getValidAreaIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(value.filter((id): id is string => typeof id === "string")),
  ].filter((id) => areaIds.has(id));
}
