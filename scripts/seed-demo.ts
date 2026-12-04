import { config } from "dotenv";

const DEMO_EMAIL = "demo-finder@example.invalid";
const DEMO_CLERK_ID = "user_demo_finder_07_6";

const DEMO_REPORTS = [
  {
    id: "00000000-0000-4000-8000-000000000761",
    category: "phone",
    area: "westlands",
    title: "A black smartphone",
    brand: "Samsung",
    color: "black",
    description: "Black phone, case cracked",
    distinguishingMarks: "crack on one corner",
  },
  {
    id: "00000000-0000-4000-8000-000000000762",
    category: "phone",
    area: "westlands",
    title: "A white phone",
    brand: "Apple",
    color: "white",
    description: null,
    distinguishingMarks: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000763",
    category: "clothing",
    area: "cbd",
    title: "A grey scarf",
    brand: null,
    color: null,
    description: null,
    distinguishingMarks: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000764",
    category: "keys",
    area: "kilimani",
    title: "House keys with a tag",
    brand: null,
    color: null,
    description: null,
    distinguishingMarks: null,
  },
] as const;

const DEMO_REPORT_IDS = DEMO_REPORTS.map(({ id }) => id);

function yesterdayInNairobi(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((entry) => entry.type === type)?.value);
  const yesterday = new Date(
    Date.UTC(part("year"), part("month") - 1, part("day")),
  );
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return yesterday;
}

function prismaCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^P\d{4}$/.test(error.code)
  ) {
    return error.code;
  }
  return null;
}

async function seedDemo(prisma: typeof import("../server/db/client").prisma) {
  return prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({
      where: {
        OR: [{ email: DEMO_EMAIL }, { clerkUserId: DEMO_CLERK_ID }],
      },
      select: { id: true, email: true, clerkUserId: true },
    });

    if (
      users.length > 1 ||
      users.some(
        (user) =>
          user.email !== DEMO_EMAIL || user.clerkUserId !== DEMO_CLERK_ID,
      )
    ) {
      throw new Error("Demo user markers conflict with an existing user.");
    }

    const user =
      users[0] ??
      (await tx.user.create({
        data: { email: DEMO_EMAIL, clerkUserId: DEMO_CLERK_ID },
        select: { id: true },
      }));

    const existingReports = await tx.report.findMany({
      where: { id: { in: DEMO_REPORT_IDS } },
      select: { id: true, reporterId: true },
    });
    if (existingReports.some((report) => report.reporterId !== user.id)) {
      throw new Error("A demo report id belongs to a different user.");
    }

    const yesterday = yesterdayInNairobi();
    for (const report of DEMO_REPORTS) {
      const [category, area] = await Promise.all([
        tx.category.findUnique({
          where: { slug: report.category },
          select: { id: true, active: true },
        }),
        tx.area.findUnique({
          where: { slug: report.area },
          select: { id: true },
        }),
      ]);
      if (!category?.active || !area) {
        throw new Error("Required demo reference data is missing or inactive.");
      }

      const data = {
        type: "FOUND" as const,
        status: "OPEN" as const,
        reporterId: user.id,
        categoryId: category.id,
        areaId: area.id,
        title: report.title,
        occurredOn: yesterday,
        brand: report.brand,
        color: report.color,
        description: report.description,
        distinguishingMarks: report.distinguishingMarks,
        submittedAt: new Date(),
      };

      await tx.report.upsert({
        where: { id: report.id },
        create: { id: report.id, ...data },
        update: data,
      });
    }

    return { reports: DEMO_REPORTS.length };
  });
}

async function cleanDemo(prisma: typeof import("../server/db/client").prisma) {
  return prisma.$transaction(async (tx) => {
    const [users, reports] = await Promise.all([
      tx.user.findMany({
        where: {
          OR: [{ email: DEMO_EMAIL }, { clerkUserId: DEMO_CLERK_ID }],
        },
        select: { id: true, email: true, clerkUserId: true },
      }),
      tx.report.findMany({
        where: { id: { in: DEMO_REPORT_IDS } },
        select: { id: true, reporterId: true },
      }),
    ]);

    if (users.length === 0) {
      if (reports.length > 0) {
        throw new Error("Demo report ids exist without the demo user.");
      }
      return { reports: 0, matches: 0, user: false };
    }

    if (
      users.length !== 1 ||
      users[0].email !== DEMO_EMAIL ||
      users[0].clerkUserId !== DEMO_CLERK_ID
    ) {
      throw new Error("Demo user markers conflict with an existing user.");
    }

    const user = users[0];
    if (reports.some((report) => report.reporterId !== user.id)) {
      throw new Error("A demo report id belongs to a different user.");
    }

    const [otherReports, notifications, userAreas] = await Promise.all([
      tx.report.count({
        where: { reporterId: user.id, id: { notIn: DEMO_REPORT_IDS } },
      }),
      tx.notification.count({ where: { userId: user.id } }),
      tx.userArea.count({ where: { userId: user.id } }),
    ]);
    if (otherReports || notifications || userAreas) {
      throw new Error("Demo user has records outside the demo seed.");
    }

    const matches = await tx.match.deleteMany({
      where: { foundReportId: { in: DEMO_REPORT_IDS } },
    });
    await tx.report.deleteMany({
      where: { id: { in: DEMO_REPORT_IDS }, reporterId: user.id },
    });
    await tx.user.delete({ where: { id: user.id } });

    const [remainingUsers, remainingReports, remainingMatches] =
      await Promise.all([
        tx.user.count({
          where: {
            OR: [{ email: DEMO_EMAIL }, { clerkUserId: DEMO_CLERK_ID }],
          },
        }),
        tx.report.count({ where: { id: { in: DEMO_REPORT_IDS } } }),
        tx.match.count({ where: { foundReportId: { in: DEMO_REPORT_IDS } } }),
      ]);
    if (remainingUsers || remainingReports || remainingMatches) {
      throw new Error("Demo cleanup left seed-related rows behind.");
    }

    return { reports: reports.length, matches: matches.count, user: true };
  });
}

async function main() {
  config({ path: ".env.local" });
  config();

  if (process.env.NODE_ENV === "production") {
    console.error("Demo seed refused in production.");
    process.exitCode = 1;
    return;
  }

  const mode = process.argv[2] ?? "seed";
  if (mode !== "seed" && mode !== "clean") {
    console.error("Use seed or clean mode.");
    process.exitCode = 1;
    return;
  }

  const { prisma } = await import("../server/db/client");
  try {
    if (mode === "seed") {
      const result = await seedDemo(prisma);
      console.log(`Demo seed ready: ${result.reports} found reports.`);
    } else {
      const result = await cleanDemo(prisma);
      console.log(
        `Demo seed cleaned: ${result.reports} reports, ${result.matches} related matches, user ${result.user ? "removed" : "absent"}.`,
      );
    }
  } catch (error) {
    const code = prismaCode(error);
    console.error(
      `Demo ${mode} failed.${code ? ` Prisma error code: ${code}.` : " No database details were logged."}`,
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch(() => {
  console.error(
    "Demo script could not start; no connection details were logged.",
  );
  process.exitCode = 1;
});
