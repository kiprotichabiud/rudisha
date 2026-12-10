import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, currentUserMock, enterCodeMock, regenerateCodeMock, errors } =
  vi.hoisted(() => {
    class NotFound extends Error {}
    class InvalidState extends Error {}
    class ValidationFailed extends Error {}

    return {
      authMock: vi.fn(),
      currentUserMock: vi.fn(),
      enterCodeMock: vi.fn(),
      regenerateCodeMock: vi.fn(),
      errors: { NotFound, InvalidState, ValidationFailed },
    };
  });

vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));
vi.mock("@/server/services/current-user", () => ({
  getCurrentAppUser: currentUserMock,
}));
vi.mock("@/server/services/handover", () => ({
  enterCode: enterCodeMock,
  regenerateCode: regenerateCodeMock,
  ...errors,
}));

import {
  enterHandoverCodeAction,
  regenerateHandoverCodeAction,
} from "./actions";

const matchId = "550e8400-e29b-41d4-a716-446655440000";

beforeEach(() => {
  vi.clearAllMocks();
  authMock.mockResolvedValue({ userId: "clerk-finder" });
  currentUserMock.mockResolvedValue({ id: "app-user", isSuspended: false });
});

describe("enterHandoverCodeAction", () => {
  it("rejects malformed action input before auth or service calls", async () => {
    const result = await enterHandoverCodeAction({ matchId, code: 517309 });

    expect(result).toEqual({
      ok: false,
      message: "Check the code and try again.",
    });
    expect(authMock).not.toHaveBeenCalled();
    expect(enterCodeMock).not.toHaveBeenCalled();
  });

  it("requires a signed-in, active user", async () => {
    authMock.mockResolvedValueOnce({ userId: null });
    const result = await enterHandoverCodeAction({ matchId, code: "123456" });

    expect(result).toEqual({
      ok: false,
      message: "Please sign in and try again.",
    });
    expect(enterCodeMock).not.toHaveBeenCalled();
  });

  it("calls the service as the authenticated app user and returns only its result", async () => {
    enterCodeMock.mockResolvedValue({ state: "wrongCode", triesLeft: 3 });

    const result = await enterHandoverCodeAction({ matchId, code: "12-3456" });

    expect(enterCodeMock).toHaveBeenCalledWith("app-user", matchId, "12-3456");
    expect(result).toEqual({
      ok: true,
      state: "wrongCode",
      triesLeft: 3,
    });
  });

  it("maps validation and unexpected errors to calm messages without exposing details", async () => {
    enterCodeMock.mockRejectedValueOnce(new errors.ValidationFailed("private"));
    await expect(
      enterHandoverCodeAction({ matchId, code: "123456" }),
    ).resolves.toMatchObject({
      ok: false,
      message: "Enter the code shown by the owner.",
    });

    enterCodeMock.mockRejectedValueOnce(new Error("database detail"));
    await expect(
      enterHandoverCodeAction({ matchId, code: "123456" }),
    ).resolves.toMatchObject({
      ok: false,
      message: "We couldn't confirm the handover. Please try again.",
    });
  });
});

describe("regenerateHandoverCodeAction", () => {
  it("does not return the new code from the server action", async () => {
    regenerateCodeMock.mockResolvedValue({ code: "517309", regenerations: 1 });

    const result = await regenerateHandoverCodeAction({ matchId });

    expect(regenerateCodeMock).toHaveBeenCalledWith("app-user", matchId);
    expect(result).toEqual({ ok: true });
    expect(JSON.stringify(result)).not.toContain("517309");
  });

  it("returns the approved regeneration-limit message", async () => {
    regenerateCodeMock.mockRejectedValueOnce(
      new errors.InvalidState(
        "You have used all new-code requests. Email support@rudisha.app.",
      ),
    );

    await expect(regenerateHandoverCodeAction({ matchId })).resolves.toEqual({
      ok: false,
      message:
        "You have used all new-code requests. Email support@rudisha.app.",
    });
  });
});
