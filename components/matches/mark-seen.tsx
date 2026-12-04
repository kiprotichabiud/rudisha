"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { markMatchSeenAction } from "@/app/(app)/(shell)/matches/actions";

export function MarkSeen({ matchId }: { matchId: string }) {
  const router = useRouter();
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void markMatchSeenAction(matchId).then((result) => {
      if (result.ok) router.refresh();
    });
  }, [matchId, router]);

  return null;
}
