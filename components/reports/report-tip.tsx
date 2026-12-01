export function ReportTip() {
  return (
    <aside className="mt-5 rounded-panel bg-green p-6 text-background">
      <p className="font-mono text-[11px] tracking-[0.12em] uppercase">TIP</p>
      <h2 className="mt-3 font-display text-2xl leading-tight">
        The more precise the place, the sooner we match.
      </h2>
      <p className="mt-3 text-sm leading-relaxed">
        Reports with a place and a 2-hour window get matched about twice as
        fast.
      </p>
    </aside>
  );
}
