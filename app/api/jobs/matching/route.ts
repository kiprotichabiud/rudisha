import { runMatching } from "@/server/jobs/run-matching";
import { hasValidCronAuthorization } from "@/server/jobs/cron-auth";

export async function GET(request: Request) {
  if (
    !hasValidCronAuthorization(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return new Response(null, { status: 401 });
  }

  try {
    return Response.json(await runMatching());
  } catch {
    return new Response(null, { status: 500 });
  }
}
