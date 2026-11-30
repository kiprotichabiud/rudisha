"use client";

import { useState } from "react";

import { AREAS } from "@/lib/areas";

import { AreaChip } from "./area-chip";

interface AreaPickerProps {
  onChange: (areaIds: string[]) => void;
  initialSelectedIds?: string[];
  disabled?: boolean;
}

const labelId = "onboarding-area-picker-label";

export function AreaPicker({
  onChange,
  initialSelectedIds = [],
  disabled = false,
}: AreaPickerProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);

  function toggleArea(areaId: string) {
    const nextSelectedIds = selectedIds.includes(areaId)
      ? selectedIds.filter((id) => id !== areaId)
      : [...selectedIds, areaId];

    setSelectedIds(nextSelectedIds);
    onChange(nextSelectedIds);
  }

  return (
    <section>
      <p
        id={labelId}
        className="mb-4 font-mono text-xs leading-5 tracking-[0.1em] text-muted-foreground uppercase"
      >
        Which areas do you move around most? We will alert you sooner.
      </p>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-3"
      >
        {AREAS.map((area) => (
          <AreaChip
            key={area.id}
            label={area.label}
            selected={selectedIds.includes(area.id)}
            onToggle={() => toggleArea(area.id)}
            disabled={disabled}
          />
        ))}
      </div>
    </section>
  );
}
