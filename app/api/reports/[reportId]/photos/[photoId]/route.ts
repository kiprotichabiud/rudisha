import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";

import { getCurrentAppUser } from "@/server/services/current-user";
import { getPhotoBytes, removePhoto } from "@/server/services/photos";

const headers = {
  "Cache-Control": "private, no-cache",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

async function actor() {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await getCurrentAppUser();
  return user.isSuspended ? null : user;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ photoId: string }> },
) {
  try {
    const user = await actor();
    if (!user) return new Response("Not found", { status: 404 });
    const { photoId } = await params;
    const photo = await getPhotoBytes(user.id, photoId);
    const etag = `"${createHash("sha256").update(photo.bytes).digest("hex")}"`;
    if (request.headers.get("if-none-match") === etag)
      return new Response(null, {
        status: 304,
        headers: { ...headers, ETag: etag },
      });
    return new Response(photo.bytes, {
      headers: { ...headers, ETag: etag, "Content-Type": photo.contentType },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ reportId: string; photoId: string }> },
) {
  try {
    const user = await actor();
    if (!user) return new Response("Not found", { status: 404 });
    const { reportId, photoId } = await params;
    await removePhoto(user.id, reportId, photoId);
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
