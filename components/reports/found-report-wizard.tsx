"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import {
  saveFoundDraftAction,
  submitFoundReportAction,
} from "@/app/(app)/reports/actions";
import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { Field } from "@/components/auth/field";
import {
  PhotoUploader,
  type PhotoInfo,
} from "@/components/reports/photo-uploader";
import { WizardLayout } from "@/components/reports/wizard-layout";
import { WhereWhenStep } from "@/components/reports/where-when-step";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { AutosaveState } from "@/components/reports/wizard-top-bar";
import {
  foundDraftSchema,
  foundItemSchema,
  foundQuestionsSchema,
  foundWhereWhenSchema,
  type FoundDraftData,
} from "@/lib/validation/report-found";
import { Textarea } from "@/components/ui/textarea";

const STEP_KEYS = ["item", "where-when", "questions", "review"] as const;
type StepKey = (typeof STEP_KEYS)[number];
type Errors = Record<string, string>;
type QuestionDraft = NonNullable<FoundDraftData["questions"]>[number];
type ItemLocation = NonNullable<FoundDraftData["itemLocation"]>;

const SUGGESTED_PROMPTS = {
  phone: [
    "What is on the phone's lock screen?",
    "Any scratches, stickers or marks?",
  ],
  wallet: [
    "What cards or papers are inside?",
    "What colour is the wallet and any marks?",
  ],
  keys: ["What is on the keyring?", "How many keys are there?"],
  bag: ["What is inside the bag?", "Any tags, stickers or marks?"],
  "id-or-documents": [
    "What colour is the holder or cover?",
    "Where was it kept before?",
  ],
  "laptop-or-tablet": [
    "What stickers or marks are on it?",
    "What is on the screen or wallpaper?",
  ],
  clothing: ["What size and brand is it?", "Any marks, tears or labels?"],
  jewellery: ["Any engraving or inscription?", "Describe the clasp or stones."],
  other: [
    "What is one detail not visible in the public listing?",
    "Any marks, damage or contents?",
  ],
} as const;

function suggestedPrompts(categorySlug?: string) {
  return (
    SUGGESTED_PROMPTS[categorySlug as keyof typeof SUGGESTED_PROMPTS] ??
    SUGGESTED_PROMPTS.other
  );
}

function suggestedQuestions(categorySlug?: string): QuestionDraft[] {
  return suggestedPrompts(categorySlug).map((prompt, index) => ({
    position: index + 1,
    prompt,
    answer: "",
  }));
}

interface FoundReportWizardProps {
  type: "FOUND";
  categories: Array<{ id: string; name: string; slug: string }>;
  areas: Array<{ id: string; name: string; slug: string }>;
  reportId: string | null;
  initialStep: StepKey;
  initialValues?: FoundDraftData;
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

function displayFoundDate(value?: Date | string | null) {
  if (!value) return "Not added";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function displayMinute(value?: number) {
  if (value === undefined) return "--:--";
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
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
    issues.map((issue) => [
      issue.path.length ? issue.path.map(String).join(".") : "form",
      issue.message,
    ]),
  );
}

function fixStepsForIssues(issues: Array<{ path: PropertyKey[] }>): StepKey[] {
  const steps = new Set<StepKey>();
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "");
    if (field === "categoryId" || field === "title") steps.add("item");
    else if (
      [
        "areaId",
        "occurredOn",
        "windowStart",
        "windowEnd",
        "locationRadiusM",
        "specificPlace",
      ].includes(field)
    ) {
      steps.add("where-when");
    } else if (
      ["questions", "itemLocation", "itemLocationNote"].includes(field)
    ) {
      steps.add("questions");
    }
  }
  return steps.size ? [...steps] : ["item", "where-when", "questions"];
}

export function FoundReportWizard({
  type,
  categories,
  areas,
  reportId: initialReportId,
  initialStep,
  initialValues = {},
  defaultAreaId,
  initialPhotos = [],
}: FoundReportWizardProps) {
  const router = useRouter();
  const [values, setValues] = useState<FoundDraftData>(() => ({
    ...initialValues,
    areaId: initialValues.areaId ?? defaultAreaId ?? undefined,
    occurredOn: initialValues.occurredOn ?? parseDateInput(todayNairobi()),
    locationRadiusM: initialValues.locationRadiusM ?? 200,
    itemLocation: initialValues.itemLocation ?? "WITH_FINDER",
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
  const [fixSteps, setFixSteps] = useState<StepKey[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [photos, setPhotos] = useState<PhotoInfo[]>(initialPhotos);

  const category = categories.find((item) => item.id === values.categoryId);
  const area = areas.find((item) => item.id === values.areaId);
  const preview = {
    categoryName: category?.name,
    title: values.title,
    areaName: area?.name,
    occurredOn: values.occurredOn,
    isPhone: category?.slug === "phone",
  };

  const saveDraft = useCallback(async () => {
    setSaveState("saving");
    setNotice("");
    const data = foundDraftSchema.safeParse(values);
    if (!data.success) {
      setSaveState("error");
      setNotice(
        "Some details could not be saved yet. Keep typing and try again.",
      );
      return false;
    }
    const currentReportId = reportIdRef.current;
    let result;
    try {
      result = await saveFoundDraftAction({
        reportId: currentReportId,
        data: data.data,
      });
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
    const isNewDraft = currentReportId === null;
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
  }, [router, step, values]);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => void saveDraft(), 1500);
    return () => window.clearTimeout(timer);
  }, [dirty, saveDraft]);

  function update<K extends keyof FoundDraftData>(
    key: K,
    value: FoundDraftData[K],
  ) {
    if (key === "categoryId") {
      const nextCategoryId = value as string | undefined;
      setValues((current) => {
        if (current.categoryId === nextCategoryId) return current;
        const previousSlug = categories.find(
          (item) => item.id === current.categoryId,
        )?.slug;
        const nextSlug = categories.find(
          (item) => item.id === nextCategoryId,
        )?.slug;
        const previousPrompts = suggestedPrompts(previousSlug);
        const nextPrompts = suggestedPrompts(nextSlug);
        return {
          ...current,
          categoryId: nextCategoryId,
          questions: current.questions?.map((question, index) =>
            index < 2 &&
            (!question.prompt || question.prompt === previousPrompts[index])
              ? { ...question, prompt: nextPrompts[index], answer: "" }
              : question,
          ),
        };
      });
    } else {
      setValues((current) => ({ ...current, [key]: value }));
    }
    setDirty(true);
    setSaveState("idle");
    setErrors((current) => {
      const next = { ...current };
      if (key === "questions") {
        for (const path of Object.keys(next)) {
          if (path.startsWith("questions.")) delete next[path];
        }
      }
      next[String(key)] = "";
      return next;
    });
  }

  async function moveTo(nextStep: StepKey) {
    setNotice("");
    setFixSteps([]);
    if (dirty || !reportIdRef.current) {
      if (!(await saveDraft())) return;
    }
    setStep(nextStep);
    const id = reportIdRef.current;
    if (id)
      router.replace(`/reports/${id}/edit?step=${nextStep}`, { scroll: false });
  }

  function continueFromItem() {
    const parsed = foundItemSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("where-when");
  }

  function continueFromWhereWhen() {
    const parsed = foundWhereWhenSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("questions");
  }

  function continueFromQuestions() {
    const categorySlug = categories.find(
      (item) => item.id === values.categoryId,
    )?.slug;
    const parsed = foundQuestionsSchema.safeParse({
      questions: values.questions ?? suggestedQuestions(categorySlug),
      itemLocation: values.itemLocation ?? "WITH_FINDER",
      itemLocationNote: values.itemLocationNote,
    });
    if (!parsed.success) {
      setErrors(errorMap(parsed.error.issues));
      return;
    }
    setErrors({});
    void moveTo("review");
  }

  async function publish() {
    setErrors({});
    setNotice("");
    setFixSteps([]);
    if ((dirty || !reportIdRef.current) && !(await saveDraft())) return;
    const id = reportIdRef.current;
    if (!id) {
      setNotice("Save the report before publishing.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitFoundReportAction(id);
      if (!result.ok) {
        if (result.issues) {
          setErrors(errorMap(result.issues));
          setFixSteps(fixStepsForIssues(result.issues));
        }
        setNotice(result.issues ? "" : result.message);
        return;
      }
      router.push("/dashboard?filed=found");
    } catch {
      setNotice("We could not publish your report. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveAndExit() {
    if ((dirty || !reportIdRef.current) && !(await saveDraft())) return;
    router.push("/dashboard");
  }

  const currentStep = STEP_KEYS.indexOf(step) + 1;
  const ensureReportId = useCallback(async () => {
    if (reportIdRef.current) return reportIdRef.current;
    if (!(await saveDraft())) return null;
    return reportIdRef.current;
  }, [saveDraft]);

  return (
    <WizardLayout
      type={type}
      currentStep={currentStep}
      autosaveState={saveState}
      savedAt={savedAt}
      preview={preview}
      onSaveAndExit={() => void saveAndExit()}
      onRetry={() => void saveDraft()}
    >
      {step === "item" ? (
        <FoundItemStep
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
          type="FOUND"
          areas={areas}
          values={values}
          errors={errors}
          update={update}
          onBack={() => void moveTo("item")}
          onContinue={continueFromWhereWhen}
        />
      ) : null}
      {step === "questions" ? (
        <FoundQuestionsStep
          questions={
            values.questions ??
            suggestedQuestions(
              categories.find((item) => item.id === values.categoryId)?.slug,
            )
          }
          itemLocation={values.itemLocation ?? "WITH_FINDER"}
          itemLocationNote={values.itemLocationNote}
          errors={errors}
          onQuestionsChange={(questions) => update("questions", questions)}
          onItemLocationChange={(location) => update("itemLocation", location)}
          onItemLocationNoteChange={(note) => update("itemLocationNote", note)}
          onBack={() => void moveTo("where-when")}
          onContinue={continueFromQuestions}
        />
      ) : null}
      {step === "review" ? (
        <FoundReviewStep
          values={values}
          reportId={reportId}
          photos={photos}
          categoryName={category?.name}
          areaName={area?.name}
          fixSteps={fixSteps}
          submitting={submitting}
          onBack={() => void moveTo("questions")}
          onEdit={(next) => void moveTo(next)}
          onPublish={() => void publish()}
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

function FoundQuestionsStep({
  questions,
  itemLocation,
  itemLocationNote,
  errors,
  onQuestionsChange,
  onItemLocationChange,
  onItemLocationNoteChange,
  onBack,
  onContinue,
}: {
  questions: QuestionDraft[];
  itemLocation: ItemLocation;
  itemLocationNote?: string | null;
  errors: Errors;
  onQuestionsChange: (questions: QuestionDraft[]) => void;
  onItemLocationChange: (location: ItemLocation) => void;
  onItemLocationNoteChange: (note: string) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  function updateQuestion(
    index: number,
    key: "prompt" | "answer",
    value: string,
  ) {
    onQuestionsChange(
      questions.map((question, questionIndex) =>
        questionIndex === index ? { ...question, [key]: value } : question,
      ),
    );
  }

  function addThirdQuestion() {
    if (questions.length >= 3) return;
    onQuestionsChange([...questions, { position: 3, prompt: "", answer: "" }]);
  }

  function removeThirdQuestion() {
    onQuestionsChange(
      questions.slice(0, 2).map((question, index) => ({
        ...question,
        position: index + 1,
      })),
    );
  }

  return (
    <div>
      <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
        STEP 3 OF 4 · PRIVATE QUESTIONS
      </p>
      <h1 className="font-display text-[42px] leading-[0.98] tracking-[-0.03em] sm:text-[62px]">
        Ask what <span className="text-rust">only the owner</span> would know.
      </h1>
      <p className="mt-5 text-lg leading-7 text-muted-foreground">
        Your answers are stored encrypted and only you can review what owners
        answer. Owners must pass these questions before they see your photos or
        can message you.
      </p>

      <div className="mt-8 grid gap-[14px]">
        {questions.map((question, index) => {
          const promptId = `found-question-${index + 1}-prompt`;
          const answerId = `found-question-${index + 1}-answer`;
          const promptError = errors[`questions.${index}.prompt`];
          const answerError = errors[`questions.${index}.answer`];
          const isOptional = index === 2;

          return (
            <section
              key={question.position}
              className="rounded-[26px] border border-border bg-card p-6"
              aria-labelledby={`${promptId}-label`}
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    id={`${promptId}-label`}
                    className="font-mono text-[11px] tracking-[0.12em] text-rust uppercase"
                  >
                    QUESTION {question.position}
                  </p>
                  <Chip>{isOptional ? "OPTIONAL" : "REQUIRED"}</Chip>
                </div>
                {isOptional ? (
                  <button
                    type="button"
                    aria-label="Remove optional third question"
                    onClick={removeThirdQuestion}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-xl text-muted-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    ×
                  </button>
                ) : null}
              </div>
              <label htmlFor={promptId} className="sr-only">
                Question {question.position}
              </label>
              <Input
                id={promptId}
                value={question.prompt}
                onChange={(event) =>
                  updateQuestion(index, "prompt", event.target.value)
                }
                maxLength={120}
                required={!isOptional}
                aria-invalid={Boolean(promptError)}
                aria-describedby={promptError ? `${promptId}-error` : undefined}
                className="h-auto border-0 bg-transparent px-0 py-1 font-display text-2xl shadow-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {promptError ? (
                <p
                  id={`${promptId}-error`}
                  role="alert"
                  className="mt-1 text-sm text-destructive"
                >
                  {promptError}
                </p>
              ) : null}
              <div className="relative mt-4">
                <label htmlFor={answerId} className="sr-only">
                  Expected answer for question {question.position}
                </label>
                <Input
                  id={answerId}
                  value={question.answer}
                  onChange={(event) =>
                    updateQuestion(index, "answer", event.target.value)
                  }
                  maxLength={200}
                  required={!isOptional}
                  aria-invalid={Boolean(answerError)}
                  aria-describedby={
                    answerError ? `${answerId}-error` : undefined
                  }
                  className="h-[55px] rounded-[16px] border border-border bg-paper pr-32 text-base shadow-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Chip
                  variant="success"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                >
                  ENCRYPTED
                </Chip>
                {answerError ? (
                  <p
                    id={`${answerId}-error`}
                    role="alert"
                    className="mt-1 text-sm text-destructive"
                  >
                    {answerError}
                  </p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      {errors.questions ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {errors.questions}
        </p>
      ) : null}
      {questions.length < 3 ? (
        <button
          type="button"
          onClick={addThirdQuestion}
          className="mt-4 w-full rounded-[26px] border border-dashed border-rust p-5 text-left font-mono text-sm tracking-[0.06em] text-rust focus-visible:outline-2 focus-visible:outline-ring"
        >
          + Add a third question (optional)
        </button>
      ) : null}

      <section
        aria-labelledby="found-item-location-heading"
        className="mt-8 rounded-[24px] border border-border bg-card p-6"
      >
        <h2
          id="found-item-location-heading"
          className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
        >
          WHERE IS THE ITEM NOW?
        </h2>
        <RadioGroup
          value={itemLocation}
          onValueChange={(value) => onItemLocationChange(value as ItemLocation)}
          aria-label="Where is the item now?"
          className="mt-5 grid gap-3"
        >
          <label className="flex cursor-pointer items-start gap-3 rounded-input border border-border p-4 text-sm focus-within:ring-2 focus-within:ring-ring">
            <RadioGroupItem value="WITH_FINDER" className="sr-only" />
            <span
              aria-hidden="true"
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${itemLocation === "WITH_FINDER" ? "border-primary" : "border-muted-foreground"}`}
            >
              {itemLocation === "WITH_FINDER" ? (
                <span className="size-2.5 rounded-full bg-primary" />
              ) : null}
            </span>
            <span>I still have it with me</span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-input border border-border p-4 text-sm focus-within:ring-2 focus-within:ring-ring">
            <RadioGroupItem value="LEFT_AT_PLACE" className="sr-only" />
            <span
              aria-hidden="true"
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${itemLocation === "LEFT_AT_PLACE" ? "border-primary" : "border-muted-foreground"}`}
            >
              {itemLocation === "LEFT_AT_PLACE" ? (
                <span className="size-2.5 rounded-full bg-primary" />
              ) : null}
            </span>
            <span>
              I left it where I found it or with the place&apos;s owner or
              management
            </span>
          </label>
        </RadioGroup>
        {errors.itemLocation ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errors.itemLocation}
          </p>
        ) : null}
        {itemLocation === "LEFT_AT_PLACE" ? (
          <div className="mt-5">
            <Field
              id="found-item-location-note"
              label="Name of the place"
              value={itemLocationNote ?? ""}
              onChange={(event) => onItemLocationNoteChange(event.target.value)}
              maxLength={120}
              error={errors.itemLocationNote}
            />
          </div>
        ) : null}
      </section>
      <p className="mt-4 text-sm text-muted-foreground">
        You review the owner&apos;s answers. We will notify you when they
        answer.
      </p>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton type="button" variant="ghost" onClick={onBack}>
          ← Back
        </AppButton>
        <AppButton type="button" variant="dark" arrow onClick={onContinue}>
          Review and publish →
        </AppButton>
      </div>
    </div>
  );
}

function FoundReviewStep({
  values,
  reportId,
  photos,
  categoryName,
  areaName,
  fixSteps,
  submitting,
  onBack,
  onEdit,
  onPublish,
}: {
  values: FoundDraftData;
  reportId: string | null;
  photos: PhotoInfo[];
  categoryName?: string;
  areaName?: string;
  fixSteps: StepKey[];
  submitting: boolean;
  onBack: () => void;
  onEdit: (step: StepKey) => void;
  onPublish: () => void;
}) {
  const itemLocation =
    values.itemLocation === "LEFT_AT_PLACE"
      ? "I left it where I found it or with the place's owner or management"
      : "I still have it with me";
  const timeWindow =
    values.windowStart !== undefined && values.windowEnd !== undefined
      ? `${displayMinute(values.windowStart)}–${displayMinute(values.windowEnd)}`
      : "Not added";

  return (
    <div>
      {/* Proposed screen, not in Figma. */}
      <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
        STEP 4 OF 4 · REVIEW
      </p>
      <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-6xl">
        Check it, then <span className="text-rust">publish it.</span>
      </h1>
      <p className="mt-5 text-lg text-muted-foreground">
        Owners will be able to find your report, but only verified owners see
        the details.
      </p>

      <div className="mt-8 grid gap-4">
        <FoundReviewCard title="Item" onEdit={() => onEdit("item")}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Category" value={categoryName || "Not added"} />
            <ReviewRow
              label="What is it?"
              value={values.title || "Not added"}
            />
          </dl>
          <p className="mb-3 mt-5 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">
            HIDDEN FROM EVERYONE EXCEPT VERIFIED OWNERS
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            <ReviewRow
              label="Description"
              value={values.description || "Not added"}
            />
            <ReviewRow label="Brand" value={values.brand || "Not added"} />
            <ReviewRow label="Colour" value={values.color || "Not added"} />
            <ReviewRow
              label="Marks or damage"
              value={values.distinguishingMarks || "Not added"}
            />
            <ReviewRow
              label="Serial number or IMEI"
              value={values.identifiers || "Not added"}
            />
          </dl>
          <div className="mt-4">
            <p className="mb-2 font-semibold">Photos</p>
            {photos.length && reportId ? (
              <div className="flex flex-wrap gap-2">
                {photos.map((photo, index) => (
                  <Image
                    key={photo.id}
                    src={`/api/reports/${reportId}/photos/${photo.id}`}
                    alt={`Found item photo ${index + 1}`}
                    width={88}
                    height={88}
                    unoptimized
                    className="h-[88px] w-[88px] rounded-xl object-cover"
                  />
                ))}
              </div>
            ) : (
              <p>No photos added.</p>
            )}
          </div>
        </FoundReviewCard>

        <FoundReviewCard
          title="Where & when"
          onEdit={() => onEdit("where-when")}
        >
          <dl className="grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Area" value={areaName || "Not added"} />
            <ReviewRow
              label="Date found"
              value={displayFoundDate(values.occurredOn)}
            />
          </dl>
          <p className="mb-3 mt-5 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">
            HIDDEN FROM EVERYONE EXCEPT VERIFIED OWNERS
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Time window" value={timeWindow} />
            <ReviewRow
              label="Specific place"
              value={values.specificPlace || "Not added"}
            />
            <ReviewRow
              label="Search radius"
              value={
                values.locationRadiusM
                  ? `${values.locationRadiusM} m`
                  : "Not added"
              }
            />
          </dl>
        </FoundReviewCard>

        <FoundReviewCard
          title="Private questions"
          onEdit={() => onEdit("questions")}
        >
          <p className="mb-4 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">
            HIDDEN FROM EVERYONE EXCEPT VERIFIED OWNERS
          </p>
          <ol className="grid gap-4">
            {(values.questions ?? []).map((question, index) => (
              <li
                key={question.position}
                className="rounded-2xl bg-secondary p-4"
              >
                <p className="font-semibold">
                  {index + 1}. {question.prompt || "Question not added"}
                </p>
                <p className="mt-2 text-muted-foreground">
                  Expected answer: {question.answer || "Not added"}
                </p>
              </li>
            ))}
          </ol>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Where is the item now?" value={itemLocation} />
            {values.itemLocation === "LEFT_AT_PLACE" ? (
              <ReviewRow
                label="Name of the place"
                value={values.itemLocationNote || "Not added"}
              />
            ) : null}
          </dl>
        </FoundReviewCard>
      </div>

      {fixSteps.length ? (
        <div
          role="alert"
          className="mt-5 rounded-card bg-rose px-5 py-4 text-sm text-destructive"
        >
          <p>
            This report is missing some details. Edit the steps below to
            continue.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {fixSteps.map((target) => (
              <button
                key={target}
                type="button"
                onClick={() => onEdit(target)}
                className="font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Fix{" "}
                {target === "where-when"
                  ? "Where & when"
                  : target === "questions"
                    ? "Private questions"
                    : "Item"}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton type="button" variant="ghost" onClick={onBack}>
          ← Back
        </AppButton>
        <AppButton
          type="button"
          variant="dark"
          disabled={submitting}
          onClick={onPublish}
        >
          {submitting ? "Publishing…" : "Publish found report →"}
        </AppButton>
      </div>
    </div>
  );
}

function FoundReviewCard({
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

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-semibold">{label}</dt>
      <dd className="mt-1 break-words text-muted-foreground">{value}</dd>
    </div>
  );
}

function FoundItemStep({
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
  categories: FoundReportWizardProps["categories"];
  values: FoundDraftData;
  errors: Errors;
  reportId: string | null;
  photos: PhotoInfo[];
  onEnsureReport: () => Promise<string | null>;
  onPhotosChange: React.Dispatch<React.SetStateAction<PhotoInfo[]>>;
  update: <K extends keyof FoundDraftData>(
    key: K,
    value: FoundDraftData[K],
  ) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <div>
      {/* Proposed screen, not in Figma. */}
      <p className="mb-5 font-mono text-xs tracking-[0.12em] text-rust uppercase">
        STEP 1 OF 4 · ITEM
      </p>
      <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-6xl">
        What did you <span className="text-rust">find?</span>
      </h1>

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
          id="found-item-title"
          label="What is it?"
          placeholder="e.g. A black smartphone"
          value={values.title ?? ""}
          onChange={(event) => update("title", event.target.value)}
          maxLength={80}
          error={errors.title}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          Keep it general, like &apos;A black smartphone&apos;. Everyone can see
          this, so leave out the model, lock screen or marks. You will use those
          for your private questions.
        </p>
      </div>

      <div className="mt-8">
        <PhotoUploader
          reportId={reportId}
          photos={photos}
          onEnsureReport={onEnsureReport}
          onPhotosChange={onPhotosChange}
          helperText="Only the verified owner can see your photos."
        />
      </div>

      <div className="mt-8">
        <FoundTextarea
          id="found-description"
          label="Describe it (optional)"
          value={values.description}
          maxLength={1000}
          helper="Used to find matches. Never shown publicly."
          onChange={(value) => update("description", value)}
        />
      </div>

      <section className="mt-8" aria-labelledby="found-private-details-heading">
        <h2
          id="found-private-details-heading"
          className="font-display text-2xl"
        >
          Private details (optional)
        </h2>
        <div className="mt-5 grid gap-5">
          <Field
            id="found-brand"
            label="Brand"
            value={values.brand ?? ""}
            onChange={(event) => update("brand", event.target.value)}
            maxLength={60}
            error={errors.brand}
          />
          <Field
            id="found-color"
            label="Colour"
            value={values.color ?? ""}
            onChange={(event) => update("color", event.target.value)}
            maxLength={40}
            error={errors.color}
          />
          <FoundTextarea
            id="found-marks"
            label="Marks or damage"
            value={values.distinguishingMarks}
            maxLength={300}
            onChange={(value) => update("distinguishingMarks", value)}
          />
          <Field
            id="found-identifiers"
            label="Serial number or IMEI"
            value={values.identifiers ?? ""}
            onChange={(event) => update("identifiers", event.target.value)}
            maxLength={120}
            error={errors.identifiers}
          />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Only used for matching and for verification. Never shown publicly.
        </p>
      </section>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton type="button" variant="ghost" onClick={onBack}>
          ← Back
        </AppButton>
        <AppButton type="button" variant="dark" arrow onClick={onContinue}>
          Continue to where &amp; when
        </AppButton>
      </div>
    </div>
  );
}

function FoundTextarea({
  id,
  label,
  value,
  maxLength,
  helper,
  onChange,
}: {
  id: string;
  label: string;
  value?: string | null;
  maxLength: number;
  helper?: string;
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
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="mt-1 flex justify-between gap-4 text-xs text-muted-foreground">
        {helper ? <span>{helper}</span> : <span />}
        <span aria-live="polite">
          {(value ?? "").length}/{maxLength}
        </span>
      </div>
    </div>
  );
}
