import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decryptAnswer, encryptAnswer } from "./answers";

const keyOne = Buffer.alloc(32, 1).toString("base64");
const keyTwo = Buffer.alloc(32, 2).toString("base64");

afterEach(() => vi.unstubAllEnvs());

describe("verification answer encryption", () => {
  it("round-trips trimmed text", () => {
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", keyOne);
    expect(decryptAnswer(encryptAnswer("  blue flower  "))).toBe("blue flower");
  });

  it("uses a different random IV for each encryption", () => {
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", keyOne);
    expect(encryptAnswer("same answer")).not.toBe(encryptAnswer("same answer"));
  });

  it("rejects a tampered ciphertext", () => {
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", keyOne);
    const [version, iv, ciphertext, tag] = encryptAnswer("secret").split(":");
    const changed = `${ciphertext[0] === "A" ? "B" : "A"}${ciphertext.slice(1)}`;
    expect(() =>
      decryptAnswer([version, iv, changed, tag].join(":")),
    ).toThrow();
  });

  it("rejects a wrong key", () => {
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", keyOne);
    const encrypted = encryptAnswer("secret");
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", keyTwo);
    expect(() => decryptAnswer(encrypted)).toThrow();
  });

  it("fails when the key is missing or invalid", () => {
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", "");
    expect(() => encryptAnswer("secret")).toThrow(/required/);
    vi.stubEnv("ANSWER_ENCRYPTION_KEY", "not-a-32-byte-key");
    expect(() => encryptAnswer("secret")).toThrow(/32 bytes/);
  });
});
