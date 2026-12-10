import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { enterCodeActionMock, routerMock } = vi.hoisted(() => ({
  enterCodeActionMock: vi.fn(),
  routerMock: { refresh: vi.fn() },
}));

vi.mock("@/app/(match)/matches/[id]/handover/actions", () => ({
  enterHandoverCodeAction: enterCodeActionMock,
}));
vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));

import { FinderHandoverScreen } from "@/components/handover/finder-handover-screen";
import type { getHandoverForParty } from "@/server/services/handover";

type FinderView = Extract<
  Awaited<ReturnType<typeof getHandoverForParty>>,
  { role: "finder" }
>;

function finderView(screenState: FinderView["screenState"]): FinderView {
  return {
    role: "finder",
    id: "match-1",
    reference: "PHO-1234",
    screenState,
    triesLeft: 4,
    foundReport: {
      title: "A black phone",
      category: { name: "Phone" },
    },
  } as FinderView;
}

function markupFor(screenState: FinderView["screenState"]) {
  const handover = finderView(screenState);
  return {
    props: JSON.stringify(handover),
    html: renderToStaticMarkup(
      createElement(FinderHandoverScreen, { handover }),
    ),
  };
}

describe("FinderHandoverScreen", () => {
  it("renders the proposed code-entry state with six accessible empty boxes", () => {
    const { html } = markupFor("finderEntry");

    expect(html).toContain("You approved them.");
    expect(html).toContain("Time to hand it back.");
    expect(html).toContain(
      "Only ask for the code when you are handing the item over.",
    );
    expect(
      html.match(/aria-label="Owner&#x27;s handover code, digit/g),
    ).toHaveLength(6);
    expect(html).toContain("Confirm handover");
  });

  it.each([
    ["finderLocked", "This code has locked. Ask the owner for a new one."],
    ["finderExpired", "This code has expired. Ask the owner for a new one."],
  ] as const)("renders the %s state without entry boxes", (state, copy) => {
    const { html } = markupFor(state);

    expect(html).toContain(copy);
    expect(html).not.toContain("digit 1 of 6");
  });

  it("renders the completed state", () => {
    const { html } = markupFor("completed");

    expect(html).toContain("Handed over.");
    expect(html).toContain("Back to dashboard");
    expect(html).toContain("See the summary");
  });

  it.each([
    "finderEntry",
    "finderLocked",
    "finderExpired",
    "completed",
  ] as const)(
    "never receives or renders a code value in the %s state",
    (state) => {
      const { props, html } = markupFor(state);

      expect(props).not.toContain("517309");
      expect(props).not.toContain("codeEnc");
      expect(html).not.toContain("517309");
      expect(html).not.toMatch(/\b\d{6}\b/);
      expect(html).not.toContain("owner-1");
    },
  );
});
