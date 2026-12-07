import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import {
  AFTER_SIGN_IN_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/lib/auth-routes";

const isPublicRoute = createRouteMatcher([
  "/",
  "/faq",
  "/safety",
  "/browse",
  "/privacy",
  "/terms",
  "/forgot-password(.*)",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/sso-callback(.*)",
]);

const isAuthRoute = createRouteMatcher([SIGN_IN_PATH, SIGN_UP_PATH]);
const isVerificationRoute = (pathname: string) =>
  /^\/matches\/[^/]+\/verify\/?$/.test(pathname);

export default clerkMiddleware(async (auth, request) => {
  if (request.nextUrl.pathname === "/api/jobs/matching") {
    return NextResponse.next();
  }

  const { userId } = await auth();

  if (userId && isAuthRoute(request)) {
    return NextResponse.redirect(new URL(AFTER_SIGN_IN_PATH, request.url));
  }

  if (
    !isPublicRoute(request) &&
    !isVerificationRoute(request.nextUrl.pathname)
  ) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
