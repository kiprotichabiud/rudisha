"use client";

import type { ReactNode } from "react";

import { ReportPreview } from "@/components/reports/report-preview";
import { SecurityCard } from "@/components/reports/security-card";
import { ReportTip } from "@/components/reports/report-tip";
import { Stepper } from "@/components/reports/stepper";
import {
  WizardTopBar,
  type AutosaveState,
} from "@/components/reports/wizard-top-bar";

interface PreviewData {
  categoryName?: string;
  title?: string | null;
  areaName?: string;
  occurredOn?: Date | string | null;
  locationRadiusM?: number | null;
  isPhone?: boolean;
}

interface WizardLayoutProps {
  type: "LOST" | "FOUND";
  currentStep: number;
  autosaveState: AutosaveState;
  savedAt: Date | null;
  preview: PreviewData;
  onSaveAndExit: () => void;
  onRetry: () => void;
  children: ReactNode;
}

export function WizardLayout({
  type,
  currentStep,
  autosaveState,
  savedAt,
  preview,
  onSaveAndExit,
  onRetry,
  children,
}: WizardLayoutProps) {
  return (
    <main className="min-h-screen bg-background px-5 pb-16 sm:px-8 xl:px-20">
      <WizardTopBar
        type={type}
        state={autosaveState}
        savedAt={savedAt}
        onSaveAndExit={onSaveAndExit}
        onRetry={onRetry}
      />
      <div className="mx-auto w-full max-w-[1440px] pt-7 sm:pt-10">
        <div className="mx-auto max-w-[1280px]">
          <Stepper type={type} currentStep={currentStep} />
          <div className="grid gap-10 lg:grid-cols-[minmax(0,760px)_minmax(300px,1fr)] lg:gap-16">
            <section className="min-w-0">{children}</section>
            <aside className="min-w-0">
              <ReportPreview type={type} {...preview} />
              {type === "FOUND" ? <SecurityCard /> : <ReportTip />}
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
