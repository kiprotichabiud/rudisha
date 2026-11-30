"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSignIn } from "@clerk/nextjs";

import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { AuthMessage } from "@/components/auth/auth-message";
import { Field } from "@/components/auth/field";
import { OneTimeCodeInput } from "@/components/auth/one-time-code-input";
import { OrDivider } from "@/components/auth/or-divider";
import {
  AFTER_SIGN_IN_PATH,
  SIGN_UP_PATH,
  SSO_CALLBACK_PATH,
  getSafeRedirectPath,
} from "@/lib/auth-routes";
import { authErrorMessage } from "@/lib/auth-errors";

export function SignInForm() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectPath =
    getSafeRedirectPath(searchParams.get("redirect_url")) ?? AFTER_SIGN_IN_PATH;
  const needsCode =
    signIn.status === "needs_second_factor" ||
    signIn.status === "needs_client_trust";

  async function finalize() {
    const { error } = await signIn.finalize({
      navigate: ({ decorateUrl }) => router.replace(decorateUrl(redirectPath)),
    });
    if (error)
      setFormError(
        authErrorMessage(error, "We couldn't complete sign-in. Try again."),
      );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fetchStatus === "fetching") return;
    setFormError("");
    setIsSubmitting(true);
    try {
      if (needsCode) {
        const { error } = await signIn.mfa.verifyEmailCode({ code });
        if (error) {
          setFormError(
            "That code could not be verified. Check it and try again.",
          );
          return;
        }
      } else {
        const { error } = await signIn.password({ emailAddress, password });
        if (error) {
          setFormError("We couldn't sign you in with those details.");
          return;
        }
        const status: string = signIn.status;
        if (
          status === "needs_second_factor" ||
          status === "needs_client_trust"
        ) {
          const { error: codeError } = await signIn.mfa.sendEmailCode();
          if (codeError) {
            setFormError(
              "Your account needs another verification step. Try again or contact support.",
            );
            return;
          }
          setFormError("We sent a verification code to your email.");
          return;
        }
        if (status === "needs_new_password") {
          router.push("/forgot-password");
          return;
        }
        if (status !== "complete") {
          setFormError(
            "We couldn't complete sign-in with the enabled verification methods.",
          );
          return;
        }
      }
      if (signIn.status === "complete") await finalize();
    } catch {
      setFormError(
        needsCode
          ? "That code could not be verified. Check it and try again."
          : "We couldn't sign you in with those details.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function googleSignIn() {
    setFormError("");
    setIsSubmitting(true);
    try {
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectUrl: redirectPath,
        redirectCallbackUrl: SSO_CALLBACK_PATH,
      });
      if (error)
        setFormError(
          authErrorMessage(error, "Google sign-in couldn't start. Try again."),
        );
    } catch (error) {
      setFormError(
        authErrorMessage(error, "Google sign-in couldn't start. Try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const busy = isSubmitting || fetchStatus === "fetching";
  const footer = (
    <p className="text-center text-sm text-muted-foreground lg:text-left">
      New to Rudisha?{" "}
      <Link
        className="font-semibold text-rust hover:underline"
        href={SIGN_UP_PATH}
      >
        Create an account
      </Link>
    </p>
  );

  return (
    <AuthSplitLayout footer={footer}>
      <div className="space-y-6">
        <div className="space-y-4">
          <Pill>SIGN IN</Pill>
          <h1 className="font-display text-[54px] leading-[0.98] tracking-[-0.04em]">
            Welcome <span className="text-rust">back.</span>
          </h1>
          <p className="text-lg leading-7 text-muted-foreground">
            Sign in to see your cases and matches.
          </p>
        </div>
        <form className="space-y-5" onSubmit={submit}>
          {needsCode ? (
            <>
              <p className="text-muted-foreground">
                Enter the verification code sent to your email.
              </p>
              <OneTimeCodeInput
                value={code}
                onChange={setCode}
                error={Boolean(errors.fields.code)}
              />
            </>
          ) : (
            <>
              <Field
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={emailAddress}
                onChange={(event) => setEmailAddress(event.target.value)}
                error={errors.fields.identifier?.message}
              />
              <Field
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.fields.password?.message}
              />
              <div className="text-right">
                <Link
                  className="text-sm font-semibold text-rust hover:underline"
                  href="/forgot-password"
                >
                  Forgot password?
                </Link>
              </div>
            </>
          )}
          {formError ? (
            <AuthMessage>{formError}</AuthMessage>
          ) : errors.global?.[0]?.message ? (
            <AuthMessage>{errors.global[0].message}</AuthMessage>
          ) : null}
          <AppButton
            className="w-full"
            disabled={busy || (needsCode && code.length !== 6)}
            type="submit"
            arrow
          >
            {busy
              ? "Signing in…"
              : needsCode
                ? "Verify and continue"
                : "Sign in"}
          </AppButton>
        </form>
        {!needsCode ? (
          <>
            <OrDivider />
            <AppButton
              className="w-full"
              disabled={busy}
              onClick={googleSignIn}
              variant="ghost"
            >
              <span aria-hidden="true" className="mr-3 font-bold">
                G
              </span>
              Continue with Google
            </AppButton>
          </>
        ) : null}
      </div>
    </AuthSplitLayout>
  );
}
