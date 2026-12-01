import { currentUser } from "@clerk/nextjs/server";

import { LostReportWizard } from "@/components/reports/lost-report-wizard";
import {
  listActiveLostCategories,
  listLostReportAreas,
} from "@/server/services/reports";

export default async function NewLostReportPage() {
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
    <LostReportWizard
      categories={categories}
      areas={areas}
      reportId={null}
      initialStep="item"
      defaultAreaId={defaultAreaId}
    />
  );
}
