"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { expiryCountdown } from "@/lib/handover";

interface HandoverCountdownProps {
  codeExpiresAt: string;
  initialCountdown: string;
}

export function HandoverCountdown({
  codeExpiresAt,
  initialCountdown,
}: HandoverCountdownProps) {
  const router = useRouter();
  const [countdown, setCountdown] = useState(initialCountdown);

  useEffect(() => {
    const expiresAt = new Date(codeExpiresAt);
    let refreshed = false;

    function update() {
      const next = expiryCountdown(new Date(), expiresAt);
      setCountdown(next);
      if (next === "expired" && !refreshed) {
        refreshed = true;
        router.refresh();
      }
    }

    update();
    const interval = window.setInterval(update, 60_000);
    const expiryTimer = window.setTimeout(
      update,
      Math.max(0, expiresAt.getTime() - Date.now()),
    );
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(expiryTimer);
    };
  }, [codeExpiresAt, router]);

  return (
    <p
      aria-live="off"
      className="mt-4 font-mono text-[10px] tracking-[0.1em] text-rust uppercase sm:text-xs"
    >
      {countdown === "expired"
        ? "CODE EXPIRED"
        : `EXPIRES IN ${countdown} · SHARE IT ONLY WITH THE FINDER`}
    </p>
  );
}
