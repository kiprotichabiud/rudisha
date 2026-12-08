import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { MyReportDetail } from "@/components/reports/my-report-detail";
import { getCurrentAppUser } from "@/server/services/current-user";
import { listOwnReportPhotos } from "@/server/services/photos";
import { getMyReport } from "@/server/services/my-reports";
import { NotFound } from "@/server/services/reports";

export default function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-16 sm:px-8">
          <LoadingSpinner label="Loading report" />
          <span aria-hidden="true">Loading report…</span>
        </main>
      }
    >
      <ReportDetailContent params={params} />
    </Suspense>
  );
}

async function ReportDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await auth.protect();
  const [{ id }, user] = await Promise.all([params, getCurrentAppUser()]);

  let report;
  let photos;
  try {
    [report, photos] = await Promise.all([
      getMyReport(user.id, id),
      listOwnReportPhotos(user.id, id),
    ]);
  } catch (error) {
    // Other people's reports and missing ones look the same on purpose.
    if (error instanceof NotFound) notFound();
    throw error;
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-12 pt-10 sm:px-8 min-[1440px]:px-20 min-[1440px]:py-14">
      <MyReportDetail report={report} photos={photos} />
    </main>
  );
}
