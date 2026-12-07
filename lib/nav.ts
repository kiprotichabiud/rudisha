export interface AppNavItem {
  label: string;
  href: string;
  enabled: boolean;
}

export const VERIFY_ENABLED = true;
export const HANDOVER_ENABLED = false;

export const appNavItems: AppNavItem[] = [
  { label: "Dashboard", href: "/dashboard", enabled: true },
  { label: "My reports", href: "/reports", enabled: false },
  { label: "Matches", href: "/matches", enabled: true },
];
