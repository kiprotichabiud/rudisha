import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function hasValidCronAuthorization(
  authorizationHeader: string | null,
  configuredSecret: string | undefined,
): boolean {
  const match = authorizationHeader?.match(/^Bearer ([^\s]+)$/);
  const providedSecret = match?.[1] ?? "";
  const expectedSecret = configuredSecret ?? "";
  const matches = timingSafeEqual(
    digest(providedSecret),
    digest(expectedSecret),
  );

  return Boolean(expectedSecret) && Boolean(match) && matches;
}
