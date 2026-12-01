import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function encryptionKey() {
  const encoded = process.env.ANSWER_ENCRYPTION_KEY;
  if (!encoded) throw new Error("ANSWER_ENCRYPTION_KEY is required.");
  const key = Buffer.from(encoded, "base64");
  if (key.byteLength !== 32)
    throw new Error("ANSWER_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  return key;
}

export function encryptAnswer(plain: string) {
  const key = encryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plain.trim(), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64"),
    ciphertext.toString("base64"),
    tag.toString("base64"),
  ].join(":");
}

export function decryptAnswer(stored: string) {
  const [version, ivEncoded, ciphertextEncoded, tagEncoded, ...rest] =
    stored.split(":");
  if (
    version !== VERSION ||
    !ivEncoded ||
    !ciphertextEncoded ||
    !tagEncoded ||
    rest.length
  )
    throw new Error("Encrypted answer format is invalid.");
  const iv = Buffer.from(ivEncoded, "base64");
  const tag = Buffer.from(tagEncoded, "base64");
  if (iv.byteLength !== IV_BYTES || tag.byteLength !== TAG_BYTES)
    throw new Error("Encrypted answer format is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextEncoded, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
