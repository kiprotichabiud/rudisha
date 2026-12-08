import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { LoadingSpinner } from "@/components/brand/loading-spinner";

import { FoundReportWizard } from "@/components/reports/found-report-wizard";
import { LostReportWizard } from "@/components/reports/lost-report-wizard";
import { getCurrentAppUser } from "@/server/services/current-user";
import {
  Forbidden,
  getOwnDraft,
  getOwnFoundDraft,
  InvalidState,
  listActiveLostCategories,
  listLostReportAreas,
  NotFound,
} from "@/server/services/reports";
import { listOwnDraftPhotos } from "@/server/services/photos";

const lostSteps = ["item", "where-when", "details", "review"] as const;
const foundSteps = ["item", "where-when", "questions", "review"] as const;
type LostStep = (typeof lostSteps)[number];
type FoundStep = (typeof foundSteps)[number];

async function loadOwnDraft(userId: string, reportId: string) {
  try {
    return {
      type: "LOST" as const,
      report: await getOwnDraft(userId, reportId),
    };
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    return {
      type: "FOUND" as const,
      report: await getOwnFoundDraft(userId, reportId),
    };
  }
}

export default function EditReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <LoadingSpinner label="Loading report" />
        </main>
      }
    >
      <EditReportContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditReportContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string | string[] }>;
}) {
  // Request-time work must happen before reading the Clerk user (prerender rule).
  await connection();
  const [{ id }, query, user] = await Promise.all([
    params,
    searchParams,
    getCurrentAppUser(),
  ]);
  if (user.isSuspended) notFound();

  let draft;
  try {
    draft = await loadOwnDraft(user.id, id);
  } catch (error) {
    if (
      error instanceof NotFound ||
      error instanceof Forbidden ||
      error instanceof InvalidState
    ) {
      notFound();
    }
    throw error;
  }
  const { report } = draft;

  const [categories, areas, photos] = await Promise.all([
    listActiveLostCategories(),
    listLostReportAreas(),
    listOwnDraftPhotos(user.id, id),
  ]);
  const requestedStep =
    typeof query.step === "string"
      ? query.step
      : query.step === undefined
        ? undefined
        : "invalid";
  const allowedRadii = [200, 500, 1000, 2000] as const;
  const locationRadiusM = allowedRadii.find(
    (radius) => radius === report.locationRadiusM,
  );

  if (draft.type === "FOUND") {
    if (requestedStep === "details") notFound();
    const initialStep: FoundStep = foundSteps.includes(
      requestedStep as FoundStep,
    )
      ? (requestedStep as FoundStep)
      : "item";

    return (
      <FoundReportWizard
        type="FOUND"
        categories={categories}
        areas={areas}
        reportId={report.id}
        initialStep={initialStep}
        initialPhotos={photos}
        initialValues={{
          categoryId: report.categoryId ?? undefined,
          title: report.title ?? undefined,
          description: report.description,
          areaId: report.areaId ?? undefined,
          occurredOn: report.occurredOn ?? undefined,
          windowStart: report.windowStart ?? undefined,
          windowEnd: report.windowEnd ?? undefined,
          locationRadiusM,
          specificPlace: report.specificPlace,
          brand: report.brand,
          color: report.color,
          distinguishingMarks: report.distinguishingMarks,
          identifiers: report.identifiers,
          itemLocation: report.itemLocation ?? undefined,
          itemLocationNote: report.itemLocationNote,
          ...(draft.report.questions.length > 0 && {
            questions: draft.report.questions,
          }),
        }}
      />
    );
  }

  if (requestedStep === "questions") notFound();
  const initialStep: LostStep = lostSteps.includes(requestedStep as LostStep)
    ? (requestedStep as LostStep)
    : "item";

  return (
    <LostReportWizard
      categories={categories}
      areas={areas}
      reportId={report.id}
      initialStep={initialStep}
      initialPhotos={photos}
      initialValues={{
        categoryId: report.categoryId ?? undefined,
        title: report.title ?? undefined,
        description: report.description,
        areaId: report.areaId ?? undefined,
        occurredOn: report.occurredOn ?? undefined,
        windowStart: report.windowStart ?? undefined,
        windowEnd: report.windowEnd ?? undefined,
        locationRadiusM,
        specificPlace: report.specificPlace,
        brand: report.brand,
        color: report.color,
        distinguishingMarks: report.distinguishingMarks,
        identifiers: report.identifiers,
        privateNotes: report.privateNotes,
      }}
    />
  );
}
