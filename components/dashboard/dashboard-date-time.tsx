"use client";

import { useEffect, useState } from "react";

import { Pill } from "@/components/brand/pill";
import { dashboardDateTime } from "@/lib/dashboard";

export function DashboardDateTime({ initialNow }: { initialNow: number }) {
  const [now, setNow] = useState(() => new Date(initialNow));

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <Pill>
      <time dateTime={now.toISOString()}>{dashboardDateTime(now)}</time>
    </Pill>
  );
}
