"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import { AppButton } from "@/components/brand/app-button";
import { Field } from "@/components/auth/field";
import { Textarea } from "@/components/ui/textarea";
import {
  PhotoUploader,
  type PhotoInfo,
} from "@/components/reports/photo-uploader";
import {
  minuteInput,
  WhereWhenStep,
} from "@/components/reports/where-when-step";
import { WizardLayout } from "@/components/reports/wizard-layout";
import type { AutosaveState } from "@/components/reports/wizard-top-bar";
import {
  lostDraftSchema,
  lostItemSchema,
  lostPrivateDetailsSchema,
  lostWhereWhenSchema,
  type LostDraftData,
} from "@/lib/validation/report-lost";
import {
  saveLostDraftAction,
  submitLostReportAction,
} from "@/app/(app)/reports/actions";

const STEP_KEYS = ["item", "where-when", "details", "review"] as const;
type StepKey = (typeof STEP_KEYS)[number];
type Errors = Record<string, string>;

interface LostReportWizardProps {
  categories: Array<{ id: string; name: string; slug: string }>;
  areas: Array<{ id: string; name: string; slug: string }>;
  reportId: string | null;
  initialStep: StepKey;
  initialValues?: LostDraftData;
  defaultAreaId?: string | null;
  initialPhotos?: PhotoInfo[];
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

function parseDateInput(value: string) {
  return value ? new Date(`${value}T12:00:00+03:00`) : undefined;
}

function defaultWindow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(
    parts.find((part) => part.type === "minute")?.value ?? 0,
  );
  const end = hour * 60 + Math.floor(minute / 30) * 30;
  const start = Math.max(0, end - 120);
  return { windowStart: start, windowEnd: end };
}

function errorMap(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Errors {
  return Object.fromEntries(
    issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]),
  );
}

function displayDate(value?: Date | string | null) {
  if (!value) return "Not added";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function LostReportWizard({
  categories,
  areas,
  reportId: initialReportId,
  initialStep,
  initialValues = {},
  defaultAreaId,
  initialPhotos = [],
}: LostReportWizardProps) {
  const router = useRouter();
  const [values, setValues] = useState<LostDraftData>(() => ({
    ...initialValues,
    areaId: initialValues.areaId ?? defaultAreaId ?? undefined,
    occurredOn: initialValues.occurredOn ?? parseDateInput(todayNairobi()),
    locationRadiusM: initialValues.locationRadiusM ?? 500,
    ...(initialValues.windowStart === undefined ||
    initialValues.windowEnd === undefined
      ? defaultWindow()
      : {}),
  }));
  const [reportId, setReportId] = useState(initialReportId);
  const reportIdRef = useRef(initialReportId);
  const [step, setStep] = useState<StepKey>(initialStep);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<AutosaveState>("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [photos, setPhotos] = useState<PhotoInfo[]>(initialPhotos);

  const category = categories.find((item) => item.id === values.categoryId);
  const area = areas.find((item) => item.id === values.areaId);
  const preview = useMemo(
    () => ({
      categoryName: category?.name,
      title: values.title,
      areaName: area?.name,
      occurredOn: values.occurredOn,
      locationRadiusM: values.locationRadiusM,
      isPhone: category?.slug === "phone",
    }),
    [
      area?.name,
      category?.name,
      category?.slug,
      values.locationRadiusM,
      values.occurredOn,
      values.title,
    ],
  );

  const saveDraft = useCallback(async () => {
    setSaveState("saving");
    setNotice("");
    const data = lostDraftSchema.safeParse(values);
    if (!data.success) {
      setSaveState("error");
      setNotice(
        "Some details could not be saved yet. Keep typing and try again.",
      );
      return false;
    }
    let result;
    try {
      result = await saveLostDraftAction({ reportId, data: data.data });
    } catch {
      setSaveState("error");
      setNotice("We could not save your report. Try again.");
      return false;
    }
    if (!result.ok) {
      setSaveState("error");
      setNotice(result.message);
      return false;
    }
    const isNewDraft = reportId === null;
    reportIdRef.current = result.data.id;
    setReportId(result.data.id);
    setDirty(false);
    setSavedAt(new Date());
    setSaveState("saved");
    if (isNewDraft) {
      router.replace(`/reports/${result.data.id}/edit?step=${step}`, {
        scroll: false,
      });
    }
    return true;
  }, [reportId, router, step, values]);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => void saveDraft(), 1500);
    return () => window.clearTimeout(timer);
  }, [dirty, saveDraft]);

  function update<K extends keyof LostDraftData>(
    key: K,
    value: LostDraftData[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setSaveState("idle");
    setErrors((current) => ({ ...current, [String(key)]: "" }));
  }

  async function moveTo(nextStep: StepKey) {
    setNotice("");
    if (dirty || !reportId) {
      if (!(await saveDraft())) return;
    }
    setStep(nextStep);
    const id = reportIdRef.current;
    if (id)
      router.replace(`/reports/${id}/edit?step=${nextStep}`, { scroll: false });
  }

  function continueFromItem() {
    const parsed = lostItemSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("where-when");
  }

  function continueFromWhereWhen() {
    const parsed = lostWhereWhenSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("details");
  }

  function continueFromDetails() {
    const parsed = lostPrivateDetailsSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("review");
  }

  async function saveAndExit() {
    if ((dirty || !reportId) && !(await saveDraft())) return;
    router.push("/dashboard");
  }

  async function submit() {
    setErrors({});
    setNotice("");
    if (dirty && !(await saveDraft())) return;
    if (!reportId) {
      setNotice("Save the report before filing it.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await submitLostReportAction(reportId);
      if (!result.ok) {
        if (result.issues) setErrors(errorMap(result.issues));
        setNotice(result.message);
        return;
      }
      router.push("/dashboard?filed=lost");
    } catch {
      setNotice("We could not file your report. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const stepIndex = STEP_KEYS.indexOf(step);
  const ensureReportId = useCallback(async () => {
    if (reportIdRef.current) return reportIdRef.current;
    if (!(await saveDraft())) return null;
    return reportIdRef.current;
  }, [saveDraft]);
  return (
    <WizardLayout
      type="LOST"
      currentStep={stepIndex + 1}
      autosaveState={saveState}
      savedAt={savedAt}
      preview={preview}
      onSaveAndExit={() => void saveAndExit()}
      onRetry={() => void saveDraft()}
    >
      {step === "item" ? (
        <ItemStep
          categories={categories}
          values={values}
          errors={errors}
          reportId={reportId}
          photos={photos}
          onEnsureReport={ensureReportId}
          onPhotosChange={setPhotos}
          update={update}
          onBack={() => router.push("/dashboard")}
          onContinue={continueFromItem}
        />
      ) : null}
      {step === "where-when" ? (
        <WhereWhenStep
          type="LOST"
          areas={areas}
          values={values}
          errors={errors}
          update={update}
          onBack={() => void moveTo("item")}
          onContinue={continueFromWhereWhen}
        />
      ) : null}
      {step === "details" ? (
        <DetailsStep
          values={values}
          errors={errors}
          update={update}
          onBack={() => void moveTo("where-when")}
          onContinue={continueFromDetails}
        />
      ) : null}
      {step === "review" ? (
        <ReviewStep
          values={values}
          reportId={reportId}
          photos={photos}
          categoryName={category?.name}
          areaName={area?.name}
          errors={errors}
          submitting={submitting}
          onBack={() => void moveTo("details")}
          onEdit={(next) => void moveTo(next)}
          onSubmit={() => void submit()}
        />
      ) : null}
      {notice ? (
        <p
          role="alert"
          className="mt-5 rounded-card bg-rose px-5 py-4 text-sm text-destructive"
        >
          {notice}
        </p>
      ) : null}
    </WizardLayout>
  );
}

function StepHeading({
  step,
  title,
  rust,
  lead,
}: {
  step: number;
  title: string;
  rust?: string;
  lead?: string;
}) {
  const names = ["ITEM", "WHERE & WHEN", "PRIVATE DETAILS", "REVIEW"];
  return (
    <>
      <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
        STEP {step} OF 4 · {names[step - 1]}
      </p>
      <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-6xl">
        {title}
        {rust ? (
          <>
            {" "}
            <span className="text-rust">{rust}</span>
          </>
        ) : null}
      </h1>
      {lead ? (
        <p className="mt-5 text-lg text-muted-foreground">{lead}</p>
      ) : null}
    </>
  );
}

function ActionRow({
  backLabel = "←  Back",
  nextLabel,
  onBack,
  onContinue,
  disabled = false,
}: {
  backLabel?: string;
  nextLabel: string;
  onBack: () => void;
  onContinue: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
      <AppButton type="button" variant="ghost" onClick={onBack}>
        {backLabel}
      </AppButton>
      <AppButton
        type="button"
        variant="dark"
        arrow
        disabled={disabled}
        onClick={onContinue}
      >
        {nextLabel}
      </AppButton>
    </div>
  );
}

function FieldTextarea({
  id,
  label,
  value,
  maxLength,
  placeholder,
  helper,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value?: string | null;
  maxLength: number;
  placeholder: string;
  helper?: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">
        {label}
      </label>
      <Textarea
        id={id}
        rows={4}
        maxLength={maxLength}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-count${error ? ` ${id}-error` : ""}`}
        className="w-full rounded-2xl border border-border bg-white px-4 py-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="mt-1 flex justify-between gap-4 text-xs text-muted-foreground">
        {helper ? <span>{helper}</span> : <span />}
        <span id={`${id}-count`}>
          {(value ?? "").length}/{maxLength}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ItemStep({
  categories,
  values,
  errors,
  reportId,
  photos,
  onEnsureReport,
  onPhotosChange,
  update,
  onBack,
  onContinue,
}: {
  categories: LostReportWizardProps["categories"];
  values: LostDraftData;
  errors: Errors;
  reportId: string | null;
  photos: PhotoInfo[];
  onEnsureReport: () => Promise<string | null>;
  onPhotosChange: React.Dispatch<React.SetStateAction<PhotoInfo[]>>;
  update: <K extends keyof LostDraftData>(
    key: K,
    value: LostDraftData[K],
  ) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <div>
      {/* Proposed step, not in Figma. */}
      <StepHeading
        step={1}
        title="What did you"
        rust="lose?"
        lead="Tell us what it is and add photos if you have any."
      />
      <fieldset className="mt-8">
        <legend className="mb-3 text-sm font-semibold">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={category.id === values.categoryId}
              onClick={() => update("categoryId", category.id)}
              className={`rounded-full border px-4 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${category.id === values.categoryId ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`}
            >
              {category.name}
            </button>
          ))}
        </div>
        {errors.categoryId ? (
          <p className="mt-2 text-sm text-destructive">{errors.categoryId}</p>
        ) : null}
      </fieldset>
      <div className="mt-8">
        <Field
          id="lost-item-title"
          label="What is it called?"
          placeholder="e.g. Black Samsung Galaxy A54"
          value={values.title ?? ""}
          onChange={(event) => update("title", event.target.value)}
          maxLength={80}
          error={errors.title}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          Finders can see this. Leave out anything only you would know, like a
          lock screen or serial number.
        </p>
      </div>
      <div className="mt-8">
        <PhotoUploader
          reportId={reportId}
          photos={photos}
          onEnsureReport={onEnsureReport}
          onPhotosChange={onPhotosChange}
        />
      </div>
      <div className="mt-8">
        <FieldTextarea
          id="description"
          label="Describe it (optional)"
          value={values.description}
          maxLength={1000}
          placeholder="Colour, size, what was in it, anything that helps us match it."
          helper="Used to find matches. Never shown publicly."
          onChange={(value) => update("description", value)}
        />
      </div>
      <ActionRow
        onBack={onBack}
        onContinue={onContinue}
        nextLabel="Continue to where & when  →"
      />
    </div>
  );
}

function DetailsStep({
  values,
  errors,
  update,
  onBack,
  onContinue,
}: {
  values: LostDraftData;
  errors: Errors;
  update: <K extends keyof LostDraftData>(
    key: K,
    value: LostDraftData[K],
  ) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <div>
      {/* Proposed step, not in Figma. */}
      <StepHeading
        step={3}
        title="What would"
        rust="only the owner know?"
        lead="These stay hidden from everyone until you prove the item is yours."
      />
      <div className="mt-8 grid gap-6">
        <Field
          id="brand"
          label="Brand (optional)"
          placeholder="e.g. Samsung"
          value={values.brand ?? ""}
          onChange={(event) => update("brand", event.target.value)}
          maxLength={60}
          error={errors.brand}
        />
        <Field
          id="color"
          label="Colour (optional)"
          placeholder="e.g. Navy blue"
          value={values.color ?? ""}
          onChange={(event) => update("color", event.target.value)}
          maxLength={40}
          error={errors.color}
        />
        <FieldTextarea
          id="marks"
          label="Distinguishing marks (optional)"
          value={values.distinguishingMarks}
          maxLength={300}
          placeholder="Scratches, stickers, engraving, repairs"
          error={errors.distinguishingMarks}
          onChange={(value) => update("distinguishingMarks", value)}
        />
        <Field
          id="identifiers"
          label="Serial number or IMEI (optional)"
          placeholder="Only you can see this"
          value={values.identifiers ?? ""}
          onChange={(event) => update("identifiers", event.target.value)}
          maxLength={120}
          error={errors.identifiers}
        />
        <FieldTextarea
          id="private-notes"
          label="Anything else only you would know (optional)"
          value={values.privateNotes}
          maxLength={1000}
          placeholder="Details that can help confirm it belongs to you"
          error={errors.privateNotes}
          onChange={(value) => update("privateNotes", value)}
        />
      </div>
      <p className="mt-5 text-sm text-muted-foreground">
        The more you add, the better we can match.
      </p>
      <ActionRow
        onBack={onBack}
        onContinue={onContinue}
        nextLabel="Continue to review  →"
      />
    </div>
  );
}

function ReviewStep({
  values,
  reportId,
  photos,
  categoryName,
  areaName,
  errors,
  submitting,
  onBack,
  onEdit,
  onSubmit,
}: {
  values: LostDraftData;
  reportId: string | null;
  photos: PhotoInfo[];
  categoryName?: string;
  areaName?: string;
  errors: Errors;
  submitting: boolean;
  onBack: () => void;
  onEdit: (step: StepKey) => void;
  onSubmit: () => void;
}) {
  const privateDetails = [
    values.brand,
    values.color,
    values.distinguishingMarks,
    values.identifiers,
    values.privateNotes,
  ].filter(Boolean);
  const stepsWithErrors = new Set(
    Object.keys(errors).map((key) =>
      key === "categoryId" || key === "title" || key === "description"
        ? "item"
        : key === "areaId" ||
            key === "occurredOn" ||
            key === "windowStart" ||
            key === "windowEnd" ||
            key === "locationRadiusM" ||
            key === "specificPlace"
          ? "where-when"
          : "details",
    ),
  );
  return (
    <div>
      {/* Proposed step, not in Figma. */}
      <StepHeading
        step={4}
        title="Check it, then"
        rust="send it."
        lead="We will watch for matches every hour and tell you when one looks likely."
      />
      <div className="mt-8 grid gap-4">
        <ReviewCard title="Item" onEdit={() => onEdit("item")}>
          <p>
            <strong>{categoryName ?? "Category not selected"}</strong> ·{" "}
            {values.title || "Name not added"}
          </p>
          {values.description ? (
            <p className="mt-2 text-muted-foreground">{values.description}</p>
          ) : null}
          {photos.length ? (
            <div className="mt-3 flex gap-2">
              {photos.map((photo) => (
                <Image
                  key={photo.id}
                  src={`/api/reports/${reportId}/photos/${photo.id}`}
                  alt="Your private item photo"
                  width={56}
                  height={56}
                  unoptimized
                  className="h-14 w-14 rounded-lg object-cover"
                />
              ))}
            </div>
          ) : null}
        </ReviewCard>
        <ReviewCard title="Where & when" onEdit={() => onEdit("where-when")}>
          <p>
            {areaName ?? "Area not selected"} · {displayDate(values.occurredOn)}
          </p>
          <p className="mt-1">
            {minuteInput(values.windowStart) || "--:--"} –{" "}
            {minuteInput(values.windowEnd) || "--:--"} ·{" "}
            {values.locationRadiusM ?? 500} m
          </p>
          {values.specificPlace ? (
            <p className="mt-1">{values.specificPlace}</p>
          ) : null}
        </ReviewCard>
        <ReviewCard title="Private details" onEdit={() => onEdit("details")}>
          <p className="mb-2 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">
            HIDDEN FROM FINDERS
          </p>
          {privateDetails.length ? (
            <ul className="list-inside list-disc">
              {privateDetails.map((value, index) => (
                <li key={`${index}-${value}`}>{value}</li>
              ))}
            </ul>
          ) : (
            <p>Nothing added</p>
          )}
        </ReviewCard>
      </div>
      {Object.keys(errors).length ? (
        <div
          role="alert"
          className="mt-5 rounded-card bg-rose px-5 py-4 text-sm text-destructive"
        >
          Please check the highlighted report details before filing.
        </div>
      ) : null}
      {stepsWithErrors.size ? (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {Array.from(stepsWithErrors).map((target) => (
            <button
              key={target}
              type="button"
              onClick={() => onEdit(target as StepKey)}
              className="font-semibold text-rust underline underline-offset-4"
            >
              Fix{" "}
              {target === "where-when"
                ? "Where & when"
                : target === "item"
                  ? "Item"
                  : "Private details"}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton type="button" variant="ghost" onClick={onBack}>
          ← Back
        </AppButton>
        <AppButton
          type="button"
          variant="dark"
          arrow
          disabled={submitting}
          onClick={onSubmit}
        >
          {submitting ? "Filing…" : "File lost report  →"}
        </AppButton>
      </div>
    </div>
  );
}

function ReviewCard({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-panel bg-card p-6">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl">{title}</h2>
        <button
          type="button"
          onClick={onEdit}
          className="text-sm font-semibold text-rust underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          Edit
        </button>
      </div>
      <div className="text-sm">{children}</div>
    </section>
  );
}
