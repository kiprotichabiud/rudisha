import { get } from "@vercel/blob";
import { NextResponse } from "next/server";

import { authorizePhotoReadAction } from "@/app/(app)/reports/actions";

export async function GET(_request: Request, { params }: { params: Promise<{ reportId: string; photoId: string }> }) {
  const { reportId, photoId } = await params;
  const photo = await authorizePhotoReadAction(reportId, photoId);
  if (!photo) return new Response("Not found", { status: 404 });
  try {
    const blob = await get(photo.storageKey, { access: "private", token: process.env.BLOB_READ_WRITE_TOKEN });
    if (!blob || blob.statusCode !== 200 || !blob.stream) return new Response("Not found", { status: 404 });
    return new Response(blob.stream, {
      headers: {
        "Content-Type": photo.contentType,
        "Content-Length": String(photo.sizeBytes),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
}
