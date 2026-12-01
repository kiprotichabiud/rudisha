import "server-only";

import { del, get, head } from "@vercel/blob";

export const MAX_REPORT_PHOTO_BYTES = 5 * 1024 * 1024;
export const REPORT_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function inspectPrivateBlob(pathname: string) {
  return head(pathname, { token: process.env.BLOB_READ_WRITE_TOKEN });
}

export async function deletePrivateBlob(pathname: string) {
  await del(pathname, { token: process.env.BLOB_READ_WRITE_TOKEN });
}

export async function readPrivateBlob(pathname: string) {
  return get(pathname, { access: "private", token: process.env.BLOB_READ_WRITE_TOKEN });
}
