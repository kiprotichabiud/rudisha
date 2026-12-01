export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";
export const VERIFY_PATH = "/sign-up/verify";
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const SSO_CALLBACK_PATH = "/sso-callback";
export const AFTER_SIGN_IN_PATH = "/dashboard";
export const AFTER_SIGN_UP_PATH = "/onboarding";
export const ONBOARDING_PATH = "/onboarding";
export const AFTER_ONBOARDING_PATH = "/dashboard";
export const REPORT_LOST_PATH = "/reports/new/lost";
export const REPORT_FOUND_PATH = "/reports/new/found";

export function getSafeRedirectPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const destination = new URL(value, "https://rudisha.invalid");
    if (destination.origin !== "https://rudisha.invalid") return null;
  } catch {
    return null;
  }
  return value;
}
