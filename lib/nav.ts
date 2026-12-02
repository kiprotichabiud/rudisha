export interface AppNavItem {
  label: string;
  href: string;
  enabled: boolean;
}

export const appNavItems: AppNavItem[] = [
  { label: "Dashboard", href: "/dashboard", enabled: true },
  { label: "My reports", href: "/reports", enabled: false },
  { label: "Matches", href: "/matches", enabled: false },
];
