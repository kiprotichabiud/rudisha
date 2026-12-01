"use client";

import { format } from "date-fns";

import { AppButton } from "@/components/brand/app-button";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const RADII = [200, 500, 1000, 2000] as const;
type Radius = (typeof RADII)[number];

export interface WhereWhenValues {
  areaId?: string;
  occurredOn?: Date | string | null;
  windowStart?: number;
  windowEnd?: number;
  locationRadiusM?: number;
  specificPlace?: string | null;
}

interface WhereWhenStepProps<TValues extends WhereWhenValues> {
  type: "LOST" | "FOUND";
  areas: Array<{ id: string; name: string; slug: string }>;
  values: TValues;
  errors: Record<string, string>;
  update: <K extends keyof TValues>(key: K, value: TValues[K]) => void;
  onBack: () => void;
  onContinue: () => void;
}

function parseDateInput(value: string) {
  return value ? new Date(`${value}T12:00:00+03:00`) : undefined;
}

function dateInputValue(value?: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (entryType: string) =>
    parts.find((entry) => entry.type === entryType)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function minuteInput(value?: number) {
  if (value === undefined) return "";
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function inputMinute(value: string) {
  if (!value) return undefined;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function WhereWhenStep<TValues extends WhereWhenValues>({
  type,
  areas,
  values,
  errors,
  update,
  onBack,
  onContinue,
}: WhereWhenStepProps<TValues>) {
  const isFound = type === "FOUND";
  const defaultRadius = isFound ? 200 : 500;
  const radius = values.locationRadiusM ?? defaultRadius;
  const areaName =
    areas.find((area) => area.id === values.areaId)?.name ?? "AREA";
  const circleSizes: Record<number, number> = {
    200: 90,
    500: 190,
    1000: 300,
    2000: 420,
  };
  const circleSize = circleSizes[radius] ?? circleSizes[defaultRadius];
  const areaId = `${type.toLowerCase()}-area`;
  const dateId = `${type.toLowerCase()}-date`;

  return (
    <div>
      {isFound ? (
        <>
          {/* Proposed screen, not in Figma. */}
          <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
            STEP 2 OF 4 · WHERE &amp; WHEN
          </p>
          <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-6xl">
            Where did you <span className="text-rust">find it?</span>
          </h1>
        </>
      ) : (
        <>
          {/* Layout follows the written spec; visual comparison to Figma 5:175 is pending access. */}
          <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
            STEP 2 OF 4 · WHERE &amp; WHEN
          </p>
          <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-6xl">
            Where did you <span className="text-rust">last have it?</span>
          </h1>
        </>
      )}
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <div>
          <label htmlFor={areaId} className="mb-2 block text-sm font-semibold">
            Area
          </label>
          <Select
            value={values.areaId ?? ""}
            onValueChange={(value) =>
              update("areaId", (value || undefined) as TValues["areaId"])
            }
          >
            <SelectTrigger
              id={areaId}
              aria-invalid={Boolean(errors.areaId)}
              className="h-12 w-full rounded-xl bg-white px-3"
            >
              <SelectValue placeholder="Choose an area" />
            </SelectTrigger>
            <SelectContent>
              {areas.map((area) => (
                <SelectItem key={area.id} value={area.id}>
                  {area.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.areaId ? (
            <p className="mt-1 text-sm text-destructive">{errors.areaId}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor={dateId} className="mb-2 block text-sm font-semibold">
            {isFound ? "Date found" : "Date"}
          </label>
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  id={dateId}
                  type="button"
                  variant="outline"
                  className="h-12 w-full justify-start rounded-xl bg-white px-3 text-left font-normal"
                />
              }
            >
              {values.occurredOn
                ? format(
                    parseDateInput(dateInputValue(values.occurredOn))!,
                    "EEE dd MMM yyyy",
                  )
                : "Choose a date"}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={
                  values.occurredOn
                    ? parseDateInput(dateInputValue(values.occurredOn))
                    : undefined
                }
                onSelect={(date) =>
                  update(
                    "occurredOn",
                    parseDateInput(
                      date ? format(date, "yyyy-MM-dd") : "",
                    ) as TValues["occurredOn"],
                  )
                }
                disabled={(date) => date > parseDateInput(todayNairobi())!}
              />
            </PopoverContent>
          </Popover>
          {errors.occurredOn ? (
            <p className="mt-1 text-sm text-destructive">{errors.occurredOn}</p>
          ) : null}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Time window</legend>
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 w-full rounded-xl bg-white px-3 font-normal"
                />
              }
            >
              {minuteInput(values.windowStart) || "From"} to{" "}
              {minuteInput(values.windowEnd) || "To"}
            </PopoverTrigger>
            <PopoverContent align="start">
              <div className="flex h-12 items-center gap-2">
                <input
                  aria-label="From"
                  type="time"
                  value={minuteInput(values.windowStart)}
                  onChange={(event) =>
                    update(
                      "windowStart",
                      inputMinute(event.target.value) as TValues["windowStart"],
                    )
                  }
                  className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-white px-2 focus-visible:outline-2 focus-visible:outline-ring"
                />
                <span aria-hidden="true">–</span>
                <input
                  aria-label="To"
                  type="time"
                  value={minuteInput(values.windowEnd)}
                  onChange={(event) =>
                    update(
                      "windowEnd",
                      inputMinute(event.target.value) as TValues["windowEnd"],
                    )
                  }
                  className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-white px-2 focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
            </PopoverContent>
          </Popover>
          {errors.windowStart || errors.windowEnd ? (
            <p className="mt-1 text-sm text-destructive">
              {errors.windowEnd || errors.windowStart}
            </p>
          ) : null}
        </fieldset>
      </div>
      <div className="mt-5">
        <Field
          id={`${type.toLowerCase()}-specific-place`}
          label="Specific place (optional)"
          placeholder={
            isFound
              ? "e.g. Sarit Centre, food court, near the escalator"
              : "e.g. Sarit Centre, food court"
          }
          value={values.specificPlace ?? ""}
          onChange={(event) =>
            update(
              "specificPlace",
              event.target.value as TValues["specificPlace"],
            )
          }
          maxLength={120}
          error={errors.specificPlace}
        />
      </div>
      <div
        aria-label={`Illustrative area radius map: ${areaName}, within ${radius} metres`}
        className="relative mt-7 h-[250px] overflow-hidden rounded-[26px] bg-mint"
      >
        <div aria-hidden="true" className="absolute inset-0 opacity-80">
          <span className="absolute left-[-5%] top-[28%] h-5 w-[110%] rotate-[-9deg] rounded-full bg-white" />
          <span className="absolute left-[-8%] top-[67%] h-4 w-[115%] rotate-[7deg] rounded-full bg-white" />
          <span className="absolute left-[28%] top-[-30%] h-[160%] w-5 rotate-[14deg] rounded-full bg-white" />
          <span className="absolute left-[72%] top-[-20%] h-[145%] w-4 rotate-[-12deg] rounded-full bg-white" />
        </div>
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-green/70 bg-green/10"
          style={{ width: `${circleSize}px`, height: `${circleSize}px` }}
        />
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-3xl"
        >
          📍
        </span>
        <span className="absolute bottom-4 left-4 z-10 rounded-full bg-foreground px-4 py-2 font-mono text-[10px] tracking-[0.1em] text-background uppercase">
          {areaName} · WITHIN {radius} M
        </span>
      </div>
      <fieldset className="mt-6">
        <legend className="mb-3 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
          {isFound ? "HOW EXACT IS THE SPOT?" : "HOW SURE ARE YOU?"}
        </legend>
        <RadioGroup
          value={String(radius)}
          onValueChange={(value) =>
            update(
              "locationRadiusM",
              Number(value) as TValues["locationRadiusM"],
            )
          }
          aria-label="Search radius"
          className="flex flex-wrap gap-2"
        >
          {RADII.map((radiusOption: Radius) => (
            <label
              key={radiusOption}
              className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${radius === radiusOption ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary"}`}
            >
              <RadioGroupItem
                value={String(radiusOption)}
                className="sr-only"
              />
              {radiusOption >= 1000
                ? `${radiusOption / 1000} km`
                : `${radiusOption} m`}
            </label>
          ))}
        </RadioGroup>
        {errors.locationRadiusM ? (
          <p className="mt-1 text-sm text-destructive">
            {errors.locationRadiusM}
          </p>
        ) : null}
      </fieldset>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton type="button" variant="ghost" onClick={onBack}>
          ← Back
        </AppButton>
        <AppButton type="button" variant="dark" arrow onClick={onContinue}>
          {isFound
            ? "Continue to private questions →"
            : "Continue to private details →"}
        </AppButton>
      </div>
    </div>
  );
}

function todayNairobi() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
