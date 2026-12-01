import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

import { getCurrentAppUser } from "@/server/services/current-user";
import { validateReportPhotoUpload } from "@/server/services/report-photos";

export async function POST(request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  try {
    const { reportId } = await params;
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const user = await getCurrentAppUser();
    if (user.isSuspended) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const match = /^reports\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.jpg$/i.exec(pathname);
        if (!match || match[1].toLowerCase() !== reportId.toLowerCase()) throw new Error("Upload not allowed");
        let metadata: { contentType?: string; sizeBytes?: number } = {};
        try { metadata = JSON.parse(clientPayload ?? "{}") as typeof metadata; } catch { throw new Error("Upload not allowed"); }
        if (!metadata.contentType || typeof metadata.sizeBytes !== "number") throw new Error("Upload not allowed");
        await validateReportPhotoUpload(user.id, reportId, metadata.contentType, metadata.sizeBytes);
        return {
          allowedContentTypes: [metadata.contentType],
          maximumSizeInBytes: 5 * 1024 * 1024,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify({ reportId }),
        };
      },
      onUploadCompleted: async () => {
        // Confirmation is an explicit authenticated action; unconfirmed uploads remain private orphans.
      },
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Upload could not be authorized." }, { status: 400 });
  }
}
