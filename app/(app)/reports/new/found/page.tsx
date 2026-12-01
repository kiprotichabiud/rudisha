import { currentUser } from "@clerk/nextjs/server";

import { FoundReportWizard } from "@/components/reports/found-report-wizard";
import {
  listActiveLostCategories,
  listLostReportAreas,
} from "@/server/services/reports";

export default async function NewFoundReportPage() {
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
