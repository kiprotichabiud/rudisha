import { currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { LoadingSpinner } from "@/components/brand/loading-spinner";

import { FoundReportWizard } from "@/components/reports/found-report-wizard";
import {
  listActiveLostCategories,
  listLostReportAreas,
} from "@/server/services/reports";

export default function NewFoundReportPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <LoadingSpinner label="Loading report" />
        </main>
      }
    >
      <NewFoundReportPageContent />
    </Suspense>
  );
}

async function NewFoundReportPageContent() {
  await connection();
  const [categories, areas, user] = await Promise.all([
    listActiveLostCategories(),
    listLostReportAreas(),
    currentUser(),
  ]);
  const firstSelectedArea = Array.isArray(user?.publicMetadata.areas)
    ? user.publicMetadata.areas.find(
        (slug): slug is string => typeof slug === "string",
      )
    : undefined;
  const defaultAreaId = areas.find(
    (area) => area.slug === firstSelectedArea,
  )?.id;

  return (
    <FoundReportWizard
      type="FOUND"
      categories={categories}
      areas={areas}
      reportId={null}
      initialStep="item"
      defaultAreaId={defaultAreaId}
    />
  );
}
