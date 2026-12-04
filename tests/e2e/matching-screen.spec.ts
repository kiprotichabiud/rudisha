import { expect, test } from "@playwright/test";

const viewportWidths = [1440, 1100, 768, 390] as const;
const privateFieldKeys = [
  /"identifiers"\s*:/i,
  /"distinguishingMarks"\s*:/i,
  /"itemLocationNote"\s*:/i,
  /"specificPlace"\s*:/i,
  /"privateNotes"\s*:/i,
  /"reporterId"\s*:/i,
  /"clerkUserId"\s*:/i,
  /"photos"\s*:/i,
];

test("matching surfaces pass responsive, accessibility and privacy checks", async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  const sameOriginBodies: Promise<string>[] = [];
  const baseUrl = testInfo.project.use.baseURL as string;

  page.on("response", (response) => {
    const resourceType = response.request().resourceType();
    if (
      response.url().startsWith(baseUrl) &&
      ["document", "fetch", "xhr"].includes(resourceType)
    ) {
      sameOriginBodies.push(response.text().catch(() => ""));
    }
  });

  await page.goto("/dashboard");
  if (new URL(page.url()).pathname !== "/dashboard") {
    console.log(
      "Sign in in the visible Edge window; the test will continue when it returns to the dashboard.",
    );
    await page.waitForURL((url) => url.pathname === "/dashboard", {
      timeout: 240_000,
    });
  }
  await expect(page.getByRole("heading", { name: "Your cases" })).toBeVisible();

  const viewportResults: Array<{
    page: string;
    width: number;
    scrollWidth: number;
  }> = [];
  async function verifyWidths(pageName: string) {
    for (const width of viewportWidths) {
      await page.setViewportSize({ width, height: 960 });
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(
        dimensions.scrollWidth,
        `${pageName} overflows at ${width}px`,
      ).toBeLessThanOrEqual(dimensions.clientWidth);
      viewportResults.push({
        page: pageName,
        width,
        scrollWidth: dimensions.scrollWidth,
      });
    }
  }

  await verifyWidths("dashboard");

  await page.goto("/matches");
  await expect(
    page.getByRole("heading", { name: "Your matches" }),
  ).toBeVisible();
  await verifyWidths("matches list");

  const suggestedCard = page
    .locator("article")
    .filter({ hasText: "SUGGESTED" })
    .first();
  const matchReview = suggestedCard.getByRole("link", { name: "Review" });
  if (!(await matchReview.count())) {
    await testInfo.attach("browser-check-note.txt", {
      body: "No SUGGESTED match was available in this signed-in account. Detail-screen, dialog, and match-payload checks were not exercised.",
      contentType: "text/plain",
    });
    console.log(
      "No suggested match is available; detail-screen checks were skipped.",
    );
    return;
  }

  const matchPath = await matchReview.getAttribute("href");
  expect(matchPath).toBeTruthy();
  await page.goto(matchPath!);
  await expect(
    page.getByRole("heading", { name: "We think we found it." }),
  ).toBeVisible();
  await verifyWidths("match detail");

  await expect(page.getByRole("img", { name: /Match score/ })).toHaveCount(1);
  await expect(
    page.getByRole("img", { name: /score \d+ of \d+/i }),
  ).toHaveCount(3);
  await expect(
    page.getByRole("region", { name: "Found report" }),
  ).toContainText("Hidden until verified");

  const claimButton = page.getByRole("button", {
    name: /This is mine, claim it/,
  });
  const notMineButton = page.getByRole("button", { name: "Not mine" });
  await expect(claimButton).toBeEnabled();
  await expect(notMineButton).toBeEnabled();

  await notMineButton.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await dialog.locator(":focus").count()).toBe(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(notMineButton).toBeFocused();

  const documents = [
    await page.content(),
    ...(await Promise.all(sameOriginBodies)),
  ];
  const leakedFieldKeys = privateFieldKeys
    .filter((pattern) => documents.some((body) => pattern.test(body)))
    .map((pattern) => pattern.source);
  expect(
    leakedFieldKeys,
    "private report field names found in page/network data",
  ).toEqual([]);

  await testInfo.attach("viewport-results.json", {
    body: JSON.stringify(viewportResults, null, 2),
    contentType: "application/json",
  });
});
