import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getCurrentAppUser } from "@/server/services/current-user";
import { addPhoto, listPhotos } from "@/server/services/photos";
import { MAX_PHOTO_BYTES } from "@/lib/photo-signature";
import {
  Forbidden,
  InvalidState,
  NotFound,
  ValidationFailed,
} from "@/server/services/reports";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  try {
    const { reportId } = await params;
    const { userId } = await auth();
    if (!userId) return new Response("Not found", { status: 404 });
    const user = await getCurrentAppUser();
    if (user.isSuspended) return new Response("Not found", { status: 404 });
    const photos = await listPhotos(user.id, reportId);
    return NextResponse.json(photos, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_PHOTO_BYTES)
    return NextResponse.json(
      { error: "That file is too large." },
      { status: 413 },
    );
  try {
    const { reportId } = await params;
    const { userId } = await auth();
    if (!userId)
      return NextResponse.json(
        { error: "Sign in to continue." },
        { status: 401 },
      );
    const user = await getCurrentAppUser();
    if (user.isSuspended)
      return NextResponse.json(
        { error: "Sign in to continue." },
        { status: 401 },
      );
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > MAX_PHOTO_BYTES)
      return NextResponse.json(
        { error: "That file is too large." },
        { status: 413 },
      );
    const photo = await addPhoto(user.id, reportId, bytes);
    return NextResponse.json(photo, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ValidationFailed) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Photo details are invalid." },
        { status: 400 },
      );
    }
    if (error instanceof NotFound || error instanceof Forbidden)
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    if (error instanceof InvalidState)
      return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json(
      { error: "We could not save the photo. Please try again." },
      { status: 500 },
    );
  }
}
