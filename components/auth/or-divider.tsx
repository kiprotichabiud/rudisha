export function OrDivider() {
  return (
    <div className="flex items-center gap-4" aria-label="Or">
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <span className="font-mono text-xs tracking-[0.12em] text-muted-foreground">
        OR
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  );
}
