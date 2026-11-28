import {
  Bell,
  ChevronRight,
  CircleUserRound,
  Home,
  ListChecks,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
} from "lucide-react";

export function MatchPhoneMock() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[340px]">
      <div className="absolute -inset-8 -z-10 rounded-full bg-rust/10 blur-3xl" />
      <div className="rounded-[48px] border-[9px] border-foreground bg-foreground p-[5px] shadow-[0_32px_80px_-24px_rgba(42,31,24,0.46)]">
        <div className="relative flex min-h-[650px] flex-col overflow-hidden rounded-[36px] bg-background px-4 pb-3 pt-1">
          <div className="absolute left-1/2 top-[9px] flex h-[27px] w-[102px] -translate-x-1/2 items-center justify-end gap-2 rounded-full bg-black px-2.5">
            <span className="h-2 w-2 rounded-full bg-[#17212d] ring-1 ring-white/10" />
          </div>
          <div className="flex h-10 items-center justify-between px-1 text-[10px] font-semibold text-foreground">
            <span>9:41</span>
            <span className="flex items-center gap-1.5">
              <span className="flex h-3 items-end gap-[2px]">
                <i className="h-1 w-[3px] rounded-sm bg-foreground" />
                <i className="h-1.5 w-[3px] rounded-sm bg-foreground" />
                <i className="h-2 w-[3px] rounded-sm bg-foreground" />
                <i className="h-2.5 w-[3px] rounded-sm bg-foreground" />
              </span>
              <span className="h-2.5 w-4 rounded-[3px] border border-foreground/70 p-[2px]">
                <span className="block h-full w-3/4 rounded-[1px] bg-foreground" />
              </span>
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-xs font-bold text-foreground">
                R
              </span>
              <span className="font-display text-base font-bold tracking-tight">
                Rudisha
              </span>
            </div>
            <span className="relative grid h-9 w-9 place-items-center rounded-full bg-card text-foreground">
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rust ring-2 ring-card" />
            </span>
          </div>

          <div className="mt-5 flex items-end justify-between">
            <div>
              <p className="font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase">
                Tuesday, 9 June
              </p>
              <h3 className="mt-1 font-display text-[25px] leading-[1.02] tracking-[-0.04em]">
                Good morning,
                <br />
                Amina
              </h3>
            </div>
            <span className="mb-1 grid h-9 w-9 place-items-center rounded-full bg-accent text-rust">
              <Search className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <p className="text-sm font-semibold">Your cases</p>
            <span className="text-[10px] font-semibold text-rust">
              View all
            </span>
          </div>

          <div className="mt-2 rounded-[22px] border border-border bg-card p-3.5 shadow-sm shadow-foreground/[0.03]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.08em] text-muted-foreground uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-rust" />
                Lost item
              </span>
              <span className="rounded-full bg-accent px-2.5 py-1 font-mono text-[8px] tracking-wide text-rust uppercase">
                Possible match
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-secondary text-foreground">
                <LockKeyhole className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">
                  Samsung Galaxy A54
                </p>
                <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <MapPin className="h-3 w-3" /> Found in Westlands
                </p>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-mint text-[11px] font-bold text-green">
                92%
              </span>
            </div>
            <div className="mt-3.5 border-t border-border pt-3">
              <div className="flex items-center justify-between font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">
                <span>Case progress</span>
                <span>Stage 3 / 6</span>
              </div>
              <div className="mt-2 flex gap-1">
                {[0, 1, 2, 3, 4, 5].map((stage) => (
                  <span
                    key={stage}
                    className={`h-1 flex-1 rounded-full ${stage < 3 ? "bg-green" : "bg-secondary"}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm font-semibold">Next step</p>
            <span className="font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">
              Just now
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 rounded-[18px] bg-paper p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-green">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold">
                Finder is reviewing answers
              </span>
              <span className="mt-0.5 block text-[9px] text-muted-foreground">
                We’ll let you know when they reply.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </div>

          <div className="mt-auto flex items-center justify-around border-t border-border pt-3 text-[8px] text-muted-foreground">
            {[
              { label: "Home", Icon: Home, active: true },
              { label: "Cases", Icon: ListChecks, active: false },
              { label: "Messages", Icon: MessageCircle, active: false },
              { label: "Profile", Icon: CircleUserRound, active: false },
            ].map(({ label, Icon, active }) => (
              <span
                key={label}
                className={`flex flex-col items-center gap-1 ${active ? "font-semibold text-rust" : ""}`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function VerifyPhoneMock() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-[340px] rounded-[38px] border-[8px] border-foreground bg-card p-4 shadow-2xl shadow-foreground/20"
    >
      <div className="mx-auto mb-5 h-1.5 w-16 rounded-full bg-secondary" />
      <div className="rounded-card bg-paper p-5">
        <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          Ownership check
        </p>
        <h3 className="mt-3 font-display text-2xl">Prove it’s yours</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Answer the finder’s private questions about the item.
        </p>
        <div className="mt-5 space-y-3">
          {["Your answer", "Your answer"].map((item, index) => (
            <div
              key={index}
              className="rounded-input border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
            >
              {item}
              <span className="mt-3 block h-2 w-2/3 rounded-full bg-secondary" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span>ATTEMPTS LEFT</span>
          <span>03</span>
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-mint px-4 py-3 text-green">
        <p className="text-sm font-semibold">Answers sent</p>
        <p className="mt-1 text-xs">Sent to the finder for review</p>
      </div>
    </div>
  );
}
