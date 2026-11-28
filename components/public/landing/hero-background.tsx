export function HeroBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-b-[48px]"
    >
      <div
        className="absolute inset-0 bg-cover"
        style={{ backgroundImage: "url('/nairobi-hero.png')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/95 to-background/20" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background/80 to-transparent" />
    </div>
  );
}
