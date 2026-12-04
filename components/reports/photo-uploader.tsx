"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";

import { LoadingSpinner } from "@/components/brand/loading-spinner";

export interface PhotoInfo {
  id: string;
  reportId: string;
  contentType: string;
  sizeBytes: number;
  position: number;
}

type UploadItem = PhotoInfo & {
  preview: string;
  progress?: number;
  error?: string;
  file?: File;
  uploading?: boolean;
};

async function resizeForUpload(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read image");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
    const result = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!result) throw new Error("Could not read image");
    if (result.size <= 1_500_000) return result;
  }
  throw new Error("That file is too large");
}

export function PhotoUploader({
  reportId,
  photos,
  onEnsureReport,
  onPhotosChange,
  helperText = "Only you can see your photos until you prove the item is yours.",
}: {
  reportId: string | null;
  photos: PhotoInfo[];
  onEnsureReport: () => Promise<string | null>;
  onPhotosChange: Dispatch<SetStateAction<PhotoInfo[]>>;
  helperText?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<UploadItem[]>(() =>
    photos.map((photo) => ({
      ...photo,
      preview: reportId ? `/api/reports/${reportId}/photos/${photo.id}` : "",
    })),
  );
  const [message, setMessage] = useState("");
  const pendingItems = items.filter((item) => item.file);
  const confirmedItems: UploadItem[] = photos.map((photo) => ({
    ...photo,
    preview: reportId ? `/api/reports/${reportId}/photos/${photo.id}` : "",
  }));
  const visibleItems = [...confirmedItems, ...pendingItems];

  async function send(file: File, localId: string) {
    const patchItem = (patch: Partial<UploadItem>) =>
      setItems((current) =>
        current.map((item) =>
          item.id === localId ? { ...item, ...patch } : item,
        ),
      );
    try {
      const id = reportId ?? (await onEnsureReport());
      if (!id) throw new Error("Upload failed. Try again");
      const image = await resizeForUpload(file);
      const xhr = new XMLHttpRequest();
      const response = await new Promise<PhotoInfo>((resolve, reject) => {
        xhr.open("POST", `/api/reports/${id}/photos`);
        xhr.setRequestHeader("Content-Type", "application/octet-stream");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable)
            patchItem({
              progress: Math.round((event.loaded / event.total) * 100),
              uploading: true,
            });
        };
        xhr.onerror = () => reject(new Error("Upload failed. Try again"));
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300) {
            let serverMessage = "Upload failed. Try again";
            try {
              const payload = JSON.parse(xhr.responseText) as {
                error?: string;
              };
              if (payload.error) serverMessage = payload.error;
            } catch {
              // Keep the generic retry message for non-JSON server errors.
            }
            return reject(
              new Error(
                xhr.status === 413 ? "That file is too large" : serverMessage,
              ),
            );
          }
          resolve(JSON.parse(xhr.responseText) as PhotoInfo);
        };
        xhr.send(image);
      });
      const photo = response;
      setItems((current) =>
        current.map((item) => {
          if (item.id !== localId) return item;
          URL.revokeObjectURL(item.preview);
          return { ...photo, preview: `/api/reports/${id}/photos/${photo.id}` };
        }),
      );
      onPhotosChange((current) => [...current, photo]);
      setMessage("");
    } catch (error) {
      const text =
        error instanceof Error ? error.message : "Upload failed. Try again";
      patchItem({
        uploading: false,
        error:
          text.includes("JPEG") ||
          text.includes("valid JPEG") ||
          text.includes("read image")
            ? "Please use a JPEG, PNG or WebP photo"
            : text.includes("large")
              ? "That file is too large"
              : "Upload failed. Try again",
        file,
      });
    }
  }

  async function chooseFiles(files: FileList | null) {
    if (!files) return;
    setMessage("");
    for (const [index, file] of Array.from(files).entries()) {
      if (items.length + index >= 3) {
        setMessage("A report can have up to 3 photos.");
        break;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setMessage("Please use a JPEG, PNG or WebP photo");
        continue;
      }
      const id = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      setItems((current) => [
        ...current,
        {
          id,
          reportId: "",
          contentType: file.type,
          sizeBytes: file.size,
          position: current.length,
          preview,
          file,
          uploading: true,
          progress: 0,
        },
      ]);
      await send(file, id);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(item: UploadItem) {
    if (item.file && item.error) {
      URL.revokeObjectURL(item.preview);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      return;
    }
    if (!reportId) return;
    const response = await fetch(`/api/reports/${reportId}/photos/${item.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setMessage("Could not remove photo. Try again.");
      return;
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    onPhotosChange((current) =>
      current.filter((photo) => photo.id !== item.id),
    );
  }

  return (
    <section aria-labelledby="photos-heading">
      <h2 id="photos-heading" className="mb-3 text-sm font-semibold">
        Photos (optional, up to 3)
      </h2>
      <div className="flex flex-wrap gap-3">
        {visibleItems.map((item) => (
          <figure
            key={item.id}
            className="relative h-24 w-24 overflow-hidden rounded-xl bg-secondary"
          >
            {/* Owner-only thumbnail; existing images are streamed through the authenticated route. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.preview}
              alt="Photo preview"
              className="h-full w-full object-cover"
            />
            {item.uploading ? (
              <figcaption
                role="status"
                className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-foreground/80 px-2 py-1 text-center text-xs text-background"
              >
                <LoadingSpinner decorative className="size-3" />
                {item.progress ?? 0}%
              </figcaption>
            ) : null}
            {item.error ? (
              <figcaption className="absolute inset-x-0 bottom-0 bg-rose px-1 py-1 text-center text-[10px] text-destructive">
                {item.error}
              </figcaption>
            ) : null}
            {!item.uploading && !item.error ? (
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => void remove(item)}
                className="absolute right-1 top-1 rounded-full bg-card px-2 py-1 text-xs"
              >
                ×
              </button>
            ) : null}
            {item.error && item.file ? (
              <button
                type="button"
                onClick={() => void send(item.file!, item.id)}
                className="absolute inset-0 bg-foreground/70 text-xs font-semibold text-background"
              >
                Try again
              </button>
            ) : null}
          </figure>
        ))}
        {items.length < 3 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-24 min-w-40 items-center justify-center rounded-xl border-2 border-dashed border-border px-5 text-sm font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
          >
            Add photos
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(event) => void chooseFiles(event.target.files)}
      />
      <p className="mt-2 text-sm text-muted-foreground">{helperText}</p>
      {message ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {message}
        </p>
      ) : null}
    </section>
  );
}
