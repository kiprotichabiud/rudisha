import { notFound } from "next/navigation";

import { LostReportWizard } from "@/components/reports/lost-report-wizard";
import { getCurrentAppUser } from "@/server/services/current-user";
import {
  Forbidden,
  getOwnDraft,
  InvalidState,
  listActiveLostCategories,
  listLostReportAreas,
  NotFound,
} from "@/server/services/reports";
import { listOwnDraftPhotos } from "@/server/services/report-photos";

const steps = ["item", "where-when", "details", "review"] as const;

export default async function EditLostReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const [{ id }, query, user] = await Promise.all([
    params,
    searchParams,
    getCurrentAppUser(),
  ]);

  let report;
  try {
    report = await getOwnDraft(user.id, id);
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

  const [categories, areas, photos] = await Promise.all([
    listActiveLostCategories(),
    listLostReportAreas(),
    listOwnDraftPhotos(user.id, id),
  ]);
  const initialStep = steps.find((step) => step === query.step) ?? "item";
  const allowedRadii = [200, 500, 1000, 2000] as const;
  const locationRadiusM = allowedRadii.find(
    (radius) => radius === report.locationRadiusM,
  );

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
