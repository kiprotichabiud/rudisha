import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { caseDateLabel, caseStatus } from "@/lib/dashboard";
import type { MyReportDetail } from "@/server/services/my-reports";

interface PhotoMeta {
  id: string;
  position: number;
}

interface MyReportDetailProps {
  report: MyReportDetail;
  photos: PhotoMeta[];
}

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Nairobi",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatMinutes(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function formatRadius(metres: number): string {
  return metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-10 flex-col gap-1 border-b border-border py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-40 shrink-0 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-base leading-6">
        {value || <span className="text-muted-foreground">Not added</span>}
      </dd>
    </div>
  );
}

function itemLocationLabel(report: MyReportDetail): string | null {
  if (report.itemLocation === "WITH_FINDER") return "With the finder";
  if (report.itemLocation === "LEFT_AT_PLACE") {
    return report.itemLocationNote
      ? `Left at ${report.itemLocationNote}`
      : "Left at a place";
  }
  return null;
}

export function MyReportDetail({ report, photos }: MyReportDetailProps) {
  const status = caseStatus(report);
  const isFound = report.type === "FOUND";
  const title = report.title?.trim() || "Untitled draft";
  const windowText =
    formatMinutes(report.windowStart) && formatMinutes(report.windowEnd)
      ? `${formatMinutes(report.windowStart)} – ${formatMinutes(report.windowEnd)}`
      : null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip variant="neutral">
            {isFound ? "Found report" : "Lost report"}
          </Chip>
          {status.hidden ? (
            <Chip variant="neutral">{report.status}</Chip>
          ) : (
            <Chip variant={status.variant}>{status.chip}</Chip>
          )}
        </div>
        <h1 className="font-display text-[40px] leading-none tracking-[-0.03em] sm:text-[52px]">
          {title}
        </h1>
        <p className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
          {report.submittedAt
            ? `Submitted ${dateTimeFormat.format(report.submittedAt)}`
            : `Saved ${dateTimeFormat.format(report.updatedAt)}`}
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="public-details"
          className="rounded-card border border-border bg-card p-6 sm:p-7"
        >
          <h2
            id="public-details"
            className="mb-2 font-display text-2xl leading-tight"
          >
            What finders see
          </h2>
          <p className="mb-4 text-sm leading-6 text-muted-foreground">
            Only these details are public. Everything else stays private.
          </p>
          <dl>
            <Row label="Category" value={report.category?.name} />
            <Row label="Title" value={report.title} />
            <Row label="Area" value={report.area?.name} />
            <Row
              label="Date"
              value={
                report.occurredOn ? caseDateLabel(report.occurredOn) : null
              }
            />
            <Row
              label="Certainty"
              value={`Within ${formatRadius(report.locationRadiusM)}`}
            />
          </dl>
        </section>

        <section
          aria-labelledby="private-details"
          className="rounded-card bg-foreground p-6 text-background sm:p-7"
        >
          <h2
            id="private-details"
            className="mb-2 font-display text-2xl leading-tight"
          >
            Only you can see this
          </h2>
          <p className="mb-4 text-sm leading-6 text-background/75">
            Hidden from finders and matches until an owner proves ownership.
          </p>
          <dl className="[&_dt]:text-background/60 [&_dd]:text-background">
            <Row label="Description" value={report.description} />
            <Row label="Specific place" value={report.specificPlace} />
            <Row label="Time window" value={windowText} />
            <Row label="Brand" value={report.brand} />
            <Row label="Colour" value={report.color} />
            <Row label="Marks" value={report.distinguishingMarks} />
            <Row label="Serial or IMEI" value={report.identifiers} />
            <Row label="Private notes" value={report.privateNotes} />
            {isFound ? (
              <Row label="Where it is now" value={itemLocationLabel(report)} />
            ) : null}
          </dl>
        </section>
      </div>

      <section aria-labelledby="photos" className="flex flex-col gap-4">
        <h2 id="photos" className="font-display text-2xl leading-tight">
          Photos
        </h2>
        {photos.length === 0 ? (
          <p className="text-sm text-muted-foreground">No photos.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {photos.map((photo) => (
              <li key={photo.id}>
                <Image
                  src={`/api/reports/${report.id}/photos/${photo.id}`}
                  alt={`Your private photo ${photo.position + 1}`}
                  width={160}
                  height={160}
                  unoptimized
                  className="h-40 w-40 rounded-card object-cover"
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {isFound ? (
        <section aria-labelledby="questions" className="flex flex-col gap-4">
          <h2 id="questions" className="font-display text-2xl leading-tight">
            Your private questions
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Owners answer these to prove an item is theirs. Your expected
            answers are encrypted and are never shown on this page.
          </p>
          {report.verificationQuestions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No questions yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {report.verificationQuestions.map((question) => (
                <li
                  key={question.position}
                  className="rounded-card border border-border bg-card p-5"
                >
                  <p className="mb-1 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                    Question {question.position}
                  </p>
                  <p className="font-semibold">{question.prompt}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}

      <nav aria-label="Report actions" className="flex flex-wrap gap-3">
        <AppButton asChild variant="ghost">
          <Link href="/reports">Back to my reports</Link>
        </AppButton>
        {report.status === "DRAFT" ? (
          <AppButton asChild variant="dark" arrow>
            <Link href={`/reports/${report.id}/edit`}>Continue editing</Link>
          </AppButton>
        ) : null}
        {report.status === "MATCHED" ? (
          <AppButton asChild variant="dark" arrow>
            <Link href="/matches">See matches</Link>
          </AppButton>
        ) : null}
        {report.status !== "DRAFT" && report.status !== "MATCHED" ? (
          <AppButton asChild variant="ghost">
            <Link href="/dashboard">Back to dashboard</Link>
          </AppButton>
        ) : null}
      </nav>
    </div>
  );
}
