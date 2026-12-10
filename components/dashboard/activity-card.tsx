import type { DashboardActivity } from "@/lib/dashboard";
import Link from "next/link";

export function ActivityCard({ items }: { items: DashboardActivity[] }) {
  return (
    <aside
      aria-labelledby="activity-heading"
      className="w-full rounded-[32px] border border-border bg-card p-6 sm:p-7 lg:w-[380px]"
    >
      <h2
        id="activity-heading"
        className="font-display text-[28px] leading-none"
      >
        Activity
      </h2>

      {items.length === 0 ? (
        <p className="mt-6 text-sm leading-6 text-muted-foreground">
          Nothing yet. Your activity will show up here.
        </p>
      ) : (
        <ol className="mt-5 flex flex-col gap-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[10px_1fr] gap-x-3 gap-y-1"
            >
              <span
                aria-hidden="true"
                className={`mt-1 h-2.5 w-2.5 rounded-full ${item.isNew ? "bg-primary" : "bg-border"}`}
              />
              <time
                dateTime={item.occurredAt.toISOString()}
                className={`font-mono text-[10px] tracking-[0.08em] uppercase ${item.isNew ? "text-rust" : "text-muted-foreground"}`}
              >
                {item.timeLabel}
              </time>
              <p className="col-start-2 text-[15px] leading-[1.45] text-foreground">
                {item.href ? (
                  <Link
                    className="rounded-sm underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    href={item.href}
                  >
                    {item.text}
                  </Link>
                ) : (
                  item.text
                )}
              </p>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
