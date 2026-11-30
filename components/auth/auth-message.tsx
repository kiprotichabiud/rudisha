export function AuthMessage({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="rounded-input bg-rose px-4 py-3 text-sm leading-6 text-destructive"
    >
      {children}
    </p>
  );
}
