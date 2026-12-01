import { describe, expect, it } from "vitest";

import { MAX_PHOTO_BYTES, sniffPhotoType } from "@/lib/photo-signature";

describe("photo signature validation", () => {
  it("accepts JPEG, PNG, and WebP based on file bytes", () => {
    expect(sniffPhotoType(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toBe(
      "image/jpeg",
    );
    expect(
      sniffPhotoType(
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe("image/png");
    expect(sniffPhotoType(new TextEncoder().encode("RIFFxxxxWEBP"))).toBe(
      "image/webp",
    );
  });

  it("rejects spoofed, unknown, and over-limit data", () => {
    expect(
      sniffPhotoType(new TextEncoder().encode("not really a jpeg")),
    ).toBeNull();
    expect(
      sniffPhotoType(new Uint8Array(MAX_PHOTO_BYTES + 1).fill(0xff)),
    ).toBeNull();
  });
});
