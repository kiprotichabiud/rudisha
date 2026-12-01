const assurances = [
  "Answers stored encrypted",
  "3 attempts per owner, per match",
  "Contact details are never shared. Chat stays inside Rudisha.",
];

export function SecurityCard() {
  return (
    <aside className="mt-5 rounded-[32px] bg-green p-6 text-background">
      <p className="font-mono text-[11px] tracking-[0.12em] uppercase">
        HIDDEN BY DESIGN
      </p>
      <h2 className="mt-3 font-display text-2xl leading-tight">
        Owners prove it. You stay safe.
      </h2>
      <ul className="mt-5 grid gap-3 text-sm leading-relaxed">
        {assurances.map((assurance) => (
          <li key={assurance} className="flex items-start gap-3">
            <span aria-hidden="true" className="font-semibold text-mint">
              ✓
            </span>
            <span>{assurance}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
