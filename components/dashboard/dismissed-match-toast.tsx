"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

export function DismissedMatchToast({ show }: { show: boolean }) {
  const shown = useRef(false);
  useEffect(() => {
    if (!show || shown.current) return;
    shown.current = true;
    toast.success("Got it. We won't suggest that one again.");
    const url = new URL(window.location.href);
    url.searchParams.delete("dismissed");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [show]);

  return null;
}
