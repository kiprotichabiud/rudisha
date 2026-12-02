"use client";

import { useEffect, useState } from "react";

export function FoundReportFiledToast({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(show);
  useEffect(() => {
    if (!show) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("filed");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    const timer = window.setTimeout(() => setVisible(false), 6000);
    return () => window.clearTimeout(timer);
  }, [show]);
  if (!visible) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm rounded-card bg-green px-5 py-4 text-sm text-background shadow-lg"
    >
      Found report published. Thank you. We will tell you when an owner shows
      up.
    </p>
  );
}
