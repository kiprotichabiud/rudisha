"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { AppButton } from "@/components/brand/app-button";
import { Field } from "@/components/auth/field";
import { saveLostDraftAction } from "@/app/(app)/reports/actions";

interface LostItemFormProps {
  categories: Array<{ id: string; name: string }>;
}

export function LostItemForm({ categories }: LostItemFormProps) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  async function saveAndContinue() {
    setError("");
    setSaved(false);
    setSaving(true);
    const result = await saveLostDraftAction({
      reportId,
      data: { categoryId, title },
    });
    setSaving(false);

    if (!result.ok) {
      const titleIssue = result.issues?.find((issue) =>
        issue.path.includes("title"),
      );
      const categoryIssue = result.issues?.find((issue) =>
        issue.path.includes("categoryId"),
      );
      setError(titleIssue?.message ?? categoryIssue?.message ?? result.message);
      return;
    }

    setReportId(result.data.id);
    setSaved(true);
  }

  return (
    <div className="mt-9 space-y-8">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const selected = category.id === categoryId;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setCategoryId(category.id)}
                className={`rounded-full border px-4 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <Field
          id="lost-item-title"
          label="What is it called?"
          placeholder="e.g. Black Samsung Galaxy A54"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          error={error}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          Finders can see this. Leave out anything only you would know, like a
          lock screen or serial number.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-card bg-rose px-5 py-4 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" aria-live="polite" className="text-sm text-green">
          AUTOSAVED
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <AppButton
          type="button"
          variant="ghost"
          onClick={() => router.push("/dashboard")}
          disabled={saving}
        >
          ← Back
        </AppButton>
        <AppButton
          type="button"
          variant="dark"
          arrow
          disabled={saving || categories.length === 0}
          onClick={() => void saveAndContinue()}
        >
          {saving ? "Saving…" : saved ? "Save changes" : "Save item details"}
        </AppButton>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No item categories are available yet.
        </p>
      ) : null}
    </div>
  );
}
