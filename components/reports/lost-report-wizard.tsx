"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { format } from "date-fns";

import { AppButton } from "@/components/brand/app-button";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
  requestPhotoUploadAction,
  confirmPhotoUploadAction,
  removePhotoAction,
  submitLostReportAction,
} from "@/app/(app)/reports/actions";

const STEP_KEYS = ["item", "where-when", "details", "review"] as const;
type StepKey = (typeof STEP_KEYS)[number];
type Errors = Record<string, string>;
const RADII = [200, 500, 1000, 2000] as const;

interface LostReportWizardProps {
  categories: Array<{ id: string; name: string; slug: string }>;
  areas: Array<{ id: string; name: string; slug: string }>;
  reportId: string | null;
  initialStep: StepKey;
  initialValues?: LostDraftData;
  defaultAreaId?: string | null;
  initialPhotos?: PhotoInfo[];
}

interface PhotoInfo { id: string; reportId: string; contentType: string; sizeBytes: number; position: number }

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
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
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

function minuteInput(value?: number) {
  if (value === undefined) return "";
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function inputMinute(value: string) {
  if (!value) return undefined;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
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
        <PhotoUploader reportId={reportId} photos={photos} onEnsureReport={onEnsureReport} onPhotosChange={onPhotosChange} />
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

type UploadItem = PhotoInfo & { preview: string; progress?: number; error?: string; file?: File; uploading?: boolean };

async function resizeForUpload(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read image");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!result) throw new Error("Could not read image");
  if (result.size > 5 * 1024 * 1024) throw new Error("That file is too large");
  return result;
}

function PhotoUploader({
  reportId,
  photos,
  onEnsureReport,
  onPhotosChange,
}: {
  reportId: string | null;
  photos: PhotoInfo[];
  onEnsureReport: () => Promise<string | null>;
  onPhotosChange: React.Dispatch<React.SetStateAction<PhotoInfo[]>>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<UploadItem[]>(() => photos.map((photo) => ({ ...photo, preview: reportId ? `/api/reports/${reportId}/photos/${photo.id}` : "" })));
  const [message, setMessage] = useState("");
  useEffect(() => {
    setItems((current) => {
      const pending = current.filter((item) => item.file);
      const confirmed = photos.map((photo) => ({ ...photo, preview: reportId ? `/api/reports/${reportId}/photos/${photo.id}` : "" }));
      return [...confirmed, ...pending];
    });
  }, [photos, reportId]);

  async function send(file: File, localId: string) {
    const patchItem = (patch: Partial<UploadItem>) => setItems((current) => current.map((item) => item.id === localId ? { ...item, ...patch } : item));
    try {
      const id = reportId ?? await onEnsureReport();
      if (!id) throw new Error("Upload failed. Try again");
      const image = await resizeForUpload(file);
      const request = await requestPhotoUploadAction({ reportId: id, contentType: "image/jpeg", sizeBytes: image.size });
      if (!request.ok) throw new Error(request.message.includes("5 MB") ? "That file is too large" : request.message);
      await upload(request.key, image, {
        access: "private",
        handleUploadUrl: `/api/reports/${id}/photos/upload`,
        clientPayload: JSON.stringify({ contentType: "image/jpeg", sizeBytes: image.size }),
        onUploadProgress: ({ percentage }) => patchItem({ progress: Math.round(percentage), uploading: true }),
      });
      const confirmed = await confirmPhotoUploadAction({ reportId: id, key: request.key });
      if (!confirmed.ok) throw new Error(confirmed.message || "Upload failed. Try again");
      const photo = confirmed.photo;
      setItems((current) => current.map((item) => {
        if (item.id !== localId) return item;
        URL.revokeObjectURL(item.preview);
        return { ...photo, preview: `/api/reports/${id}/photos/${photo.id}` };
      }));
      onPhotosChange((current) => [...current, photo]);
      setMessage("");
    } catch (error) {
      const text = error instanceof Error ? error.message : "Upload failed. Try again";
      patchItem({ uploading: false, error: text.includes("JPEG") ? "Please use a JPEG, PNG or WebP photo" : text.includes("large") ? "That file is too large" : "Upload failed. Try again", file });
    }
  }

  async function chooseFiles(files: FileList | null) {
    if (!files) return;
    setMessage("");
    for (const [index, file] of Array.from(files).entries()) {
      if (items.length + index >= 3) { setMessage("A report can have up to 3 photos."); break; }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setMessage("Please use a JPEG, PNG or WebP photo"); continue; }
      const id = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      setItems((current) => [...current, { id, reportId: "", contentType: file.type, sizeBytes: file.size, position: current.length, preview, file, uploading: true, progress: 0 }]);
      await send(file, id);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(item: UploadItem) {
    if (item.file && item.error) {
      URL.revokeObjectURL(item.preview);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      return;
    }
    if (!reportId) return;
    const result = await removePhotoAction({ reportId, photoId: item.id });
    if (!result.ok) { setMessage(result.message); return; }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    onPhotosChange((current) => current.filter((photo) => photo.id !== item.id));
  }

  return (
    <section aria-labelledby="photos-heading">
      <h2 id="photos-heading" className="mb-3 text-sm font-semibold">Photos (optional, up to 3)</h2>
      <div className="flex flex-wrap gap-3">
        {items.map((item) => (
          <figure key={item.id} className="relative h-24 w-24 overflow-hidden rounded-xl bg-secondary">
            {/* Owner-only thumbnail; existing images are streamed through the authenticated route. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt="Photo preview" className="h-full w-full object-cover" />
            {item.uploading ? <figcaption className="absolute inset-x-0 bottom-0 bg-foreground/80 px-2 py-1 text-center text-xs text-background">{item.progress ?? 0}%</figcaption> : null}
            {item.error ? <figcaption className="absolute inset-x-0 bottom-0 bg-rose px-1 py-1 text-center text-[10px] text-destructive">{item.error}</figcaption> : null}
            {!item.uploading && !item.error ? <button type="button" aria-label="Remove photo" onClick={() => void remove(item)} className="absolute right-1 top-1 rounded-full bg-card px-2 py-1 text-xs">×</button> : null}
            {item.error && item.file ? <button type="button" onClick={() => void send(item.file!, item.id)} className="absolute inset-0 bg-foreground/70 text-xs font-semibold text-background">Try again</button> : null}
          </figure>
        ))}
        {items.length < 3 ? (
          <button type="button" onClick={() => inputRef.current?.click()} className="flex h-24 min-w-40 items-center justify-center rounded-xl border-2 border-dashed border-border px-5 text-sm font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">Add photos</button>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => void chooseFiles(event.target.files)} />
      <p className="mt-2 text-sm text-muted-foreground">Only you can see your photos until you prove the item is yours.</p>
      {message ? <p role="alert" className="mt-2 text-sm text-destructive">{message}</p> : null}
    </section>
  );
}

function WhereWhenStep({
  areas,
  values,
  errors,
  update,
  onBack,
  onContinue,
}: {
  areas: LostReportWizardProps["areas"];
  values: LostDraftData;
  errors: Errors;
  update: <K extends keyof LostDraftData>(
    key: K,
    value: LostDraftData[K],
  ) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const areaName =
    areas.find((area) => area.id === values.areaId)?.name ?? "AREA";
  const circleSize = { 200: 90, 500: 190, 1000: 300, 2000: 420 }[
    values.locationRadiusM ?? 500
  ];
  return (
    <div>
      {/* Layout follows the written spec; visual comparison to Figma 5:175 is pending access. */}
      <StepHeading step={2} title="Where did you" rust="last have it?" />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <div>
          <label
            htmlFor="lost-area"
            className="mb-2 block text-sm font-semibold"
          >
            Area
          </label>
          <Select value={values.areaId ?? ""} onValueChange={(value) => update("areaId", value || undefined)}>
            <SelectTrigger id="lost-area" aria-invalid={Boolean(errors.areaId)} className="h-12 w-full rounded-xl bg-white px-3">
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
          <label
            htmlFor="lost-date"
            className="mb-2 block text-sm font-semibold"
          >
            Date
          </label>
          <Popover>
            <PopoverTrigger render={<Button id="lost-date" type="button" variant="outline" className="h-12 w-full justify-start rounded-xl bg-white px-3 text-left font-normal" />}>
              {values.occurredOn ? format(parseDateInput(dateInputValue(values.occurredOn))!, "EEE dd MMM yyyy") : "Choose a date"}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar mode="single" selected={values.occurredOn ? parseDateInput(dateInputValue(values.occurredOn)) : undefined} onSelect={(date) => update("occurredOn", date ? parseDateInput(format(date, "yyyy-MM-dd")) : undefined)} disabled={(date) => date > parseDateInput(todayNairobi())!} />
            </PopoverContent>
          </Popover>
          {errors.occurredOn ? (
            <p className="mt-1 text-sm text-destructive">{errors.occurredOn}</p>
          ) : null}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Time window</legend>
          <Popover>
            <PopoverTrigger render={<Button type="button" variant="outline" className="h-12 w-full rounded-xl bg-white px-3 font-normal" />}>
              {minuteInput(values.windowStart) || "From"} to {minuteInput(values.windowEnd) || "To"}
            </PopoverTrigger>
            <PopoverContent align="start">
          <div className="flex h-12 items-center gap-2">
            <input
              aria-label="From"
              type="time"
              value={minuteInput(values.windowStart)}
              onChange={(event) =>
                update("windowStart", inputMinute(event.target.value))
              }
              className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-white px-2 focus-visible:outline-2 focus-visible:outline-ring"
            />
            <span aria-hidden="true">–</span>
            <input
              aria-label="To"
              type="time"
              value={minuteInput(values.windowEnd)}
              onChange={(event) =>
                update("windowEnd", inputMinute(event.target.value))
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
          id="specific-place"
          label="Specific place (optional)"
          placeholder="e.g. Sarit Centre, food court"
          value={values.specificPlace ?? ""}
          onChange={(event) => update("specificPlace", event.target.value)}
          maxLength={120}
          error={errors.specificPlace}
        />
      </div>
      <div
        aria-label={`Illustrative area radius map: ${areaName}, within ${values.locationRadiusM ?? 500} metres`}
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
          {areaName} · WITHIN {values.locationRadiusM ?? 500} M
        </span>
      </div>
      <fieldset className="mt-6">
        <legend className="mb-3 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
          HOW SURE ARE YOU?
        </legend>
        <RadioGroup value={String(values.locationRadiusM ?? 500)} onValueChange={(value) => update("locationRadiusM", Number(value))} aria-label="Search radius" className="flex flex-wrap gap-2">
          {RADII.map((radius) => (
            <label key={radius} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${(values.locationRadiusM ?? 500) === radius ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary"}`}>
              <RadioGroupItem value={String(radius)} className="sr-only" />
              {radius >= 1000 ? `${radius / 1000} km` : `${radius} m`}
            </label>
          ))}
        </RadioGroup>
        {errors.locationRadiusM ? (
          <p className="mt-1 text-sm text-destructive">
            {errors.locationRadiusM}
          </p>
        ) : null}
      </fieldset>
      <ActionRow
        onBack={onBack}
        onContinue={onContinue}
        nextLabel="Continue to private details  →"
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
          {photos.length ? <div className="mt-3 flex gap-2">{photos.map((photo) => <img key={photo.id} src={`/api/reports/${reportId}/photos/${photo.id}`} alt="Your private item photo" className="h-14 w-14 rounded-lg object-cover" />)}</div> : null}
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
