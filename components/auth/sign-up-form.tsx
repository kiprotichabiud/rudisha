"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSignUp } from "@clerk/nextjs";

import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { AuthMessage } from "@/components/auth/auth-message";
import { Field } from "@/components/auth/field";
import { OrDivider } from "@/components/auth/or-divider";
import { AFTER_SIGN_UP_PATH, VERIFY_PATH } from "@/lib/auth-routes";
import { authErrorMessage } from "@/lib/auth-errors";

function splitName(fullName: string) {
  const normalizedName = fullName.trim().replace(/\s+/g, " ");
  const firstSpace = normalizedName.indexOf(" ");

  return firstSpace === -1
    ? { firstName: normalizedName, lastName: undefined }
    : {
        firstName: normalizedName.slice(0, firstSpace),
        lastName: normalizedName.slice(firstSpace + 1),
      };
}

export function SignUpForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOauthContinuation = searchParams.get("oauth") === "continue";
  const [fullName, setFullName] = useState(
    [signUp.firstName, signUp.lastName].filter(Boolean).join(" "),
  );
  const [emailAddress, setEmailAddress] = useState(signUp.emailAddress ?? "");
  const [password, setPassword] = useState("");
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signUp || !legalAccepted) return;

    setFormError("");
    setIsSubmitting(true);

    try {
      const { firstName, lastName } = splitName(fullName);
      const { error } = await signUp.password({
        emailAddress,
        password,
        firstName,
        lastName,
        legalAccepted: true,
      });

      if (error) {
        setFormError(
          authErrorMessage(
            error,
            "We couldn't create your account. Try again.",
          ),
        );
        return;
      }

      if (signUp.status === "complete") {
        const { error: finalizeError } = await signUp.finalize({
          navigate: ({ decorateUrl }) => {
            router.replace(decorateUrl(AFTER_SIGN_UP_PATH));
          },
        });
        if (finalizeError) {
          setFormError(
            authErrorMessage(
              finalizeError,
              "Your account was created, but we couldn't sign you in.",
            ),
          );
        }
        return;
      }

      const { error: sendCodeError } =
        await signUp.verifications.sendEmailCode();
      if (sendCodeError) {
        setFormError(
          authErrorMessage(
            sendCodeError,
            "We couldn't send a verification code. Try again.",
          ),
        );
        return;
      }

      router.push(VERIFY_PATH);
    } catch (error) {
      setFormError(
        authErrorMessage(error, "We couldn't create your account. Try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignUp() {
    if (!signUp || !legalAccepted) return;
    setFormError("");
    setIsSubmitting(true);

    try {
      const { error } = await signUp.sso({
        strategy: "oauth_google",
        redirectUrl: AFTER_SIGN_UP_PATH,
        redirectCallbackUrl: "/sso-callback",
        legalAccepted: true,
      });
      if (error) {
        setFormError(
          authErrorMessage(error, "Google sign-up couldn't start. Try again."),
        );
      }
    } catch (error) {
      setFormError(
        authErrorMessage(error, "Google sign-up couldn't start. Try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function continueOauthSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signUp || !legalAccepted) return;
    setFormError("");
    setIsSubmitting(true);

    try {
      const { firstName, lastName } = splitName(fullName);
      const { error } = await signUp.update({
        firstName,
        lastName,
        legalAccepted: true,
      });
      if (error) {
        setFormError(
          authErrorMessage(error, "We couldn't finish creating your account."),
        );
        return;
      }

      if (signUp.status === "complete") {
        const { error: finalizeError } = await signUp.finalize({
          navigate: ({ decorateUrl }) => {
            router.replace(decorateUrl(AFTER_SIGN_UP_PATH));
          },
        });
        if (finalizeError) {
          setFormError(
            authErrorMessage(
              finalizeError,
              "Your account was created, but we couldn't sign you in.",
            ),
          );
        }
      } else {
        setFormError(
          "One more account detail is required. Check your name and try again.",
        );
      }
    } catch (error) {
      setFormError(
        authErrorMessage(error, "We couldn't finish creating your account."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const isBusy = isSubmitting || fetchStatus === "fetching";
  const fullNameError =
    errors.fields.firstName?.message ?? errors.fields.lastName?.message;
  const globalError = formError || errors.global?.[0]?.message || "";

  const consent = (
    <label className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
      <input
        checked={legalAccepted}
        className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-2 focus-visible:outline-ring"
        onChange={(event) => setLegalAccepted(event.target.checked)}
        required
        type="checkbox"
      />
      <span>
        I agree to the{" "}
        <Link className="text-rust underline underline-offset-4" href="/terms">
          Terms
        </Link>{" "}
        and{" "}
        <Link
          className="text-rust underline underline-offset-4"
          href="/privacy"
        >
          Privacy Policy
        </Link>
        .
      </span>
    </label>
  );

  const footer = (
    <p className="text-center text-sm text-muted-foreground lg:text-left">
      Already have an account?{" "}
      <Link
        className="font-semibold text-rust underline-offset-4 hover:underline"
        href="/sign-in"
      >
        Sign in
      </Link>
    </p>
  );

  return (
    <AuthSplitLayout footer={footer}>
      <div className="space-y-5">
        <div className="space-y-4">
          <Pill>STEP 1 OF 3 · CREATE ACCOUNT</Pill>
          <h1 className="font-display text-[54px] leading-[0.98] tracking-[-0.04em]">
            {isOauthContinuation
              ? "Finish your account."
              : "Create your account."}
          </h1>
          <p className="text-lg leading-7 text-muted-foreground">
            {isOauthContinuation
              ? "One last step before you can report, match and collect."
              : "Two minutes. One verified email. Then you can report, match and collect."}
          </p>
        </div>

        {isOauthContinuation ? (
          <form className="space-y-5" onSubmit={continueOauthSignUp}>
            <Field
              autoComplete="name"
              error={fullNameError}
              id="full-name"
              label="Full name"
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Amina Wanjiru"
              required
              value={fullName}
            />
            {globalError ? <AuthMessage>{globalError}</AuthMessage> : null}
            {consent}
            <div id="clerk-captcha" />
            <AppButton
              className="w-full"
              disabled={isBusy || !legalAccepted}
              type="submit"
              arrow
            >
              {isBusy ? "Finishing…" : "Finish account"}
            </AppButton>
          </form>
        ) : (
          <div className="space-y-5">
            <form className="space-y-5" onSubmit={handleSubmit}>
              <Field
                autoComplete="name"
                error={fullNameError}
                id="full-name"
                label="Full name"
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Amina Wanjiru"
                required
                value={fullName}
              />
              <Field
                autoComplete="email"
                error={errors.fields.emailAddress?.message}
                id="email"
                label="Email"
                onChange={(event) => setEmailAddress(event.target.value)}
                placeholder="amina.w@example.com"
                required
                type="email"
                value={emailAddress}
              />
              <Field
                autoComplete="new-password"
                error={errors.fields.password?.message}
                id="password"
                label="Password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
              {globalError ? <AuthMessage>{globalError}</AuthMessage> : null}
              {consent}
              <div id="clerk-captcha" />
              <AppButton
                className="w-full"
                disabled={isBusy || !legalAccepted}
                type="submit"
                arrow
              >
                {isBusy ? "Creating account…" : "Create account"}
              </AppButton>
            </form>

            <OrDivider />

            <AppButton
              className="w-full"
              disabled={isBusy || !legalAccepted}
              onClick={handleGoogleSignUp}
              variant="ghost"
            >
              <span aria-hidden="true" className="mr-3 font-bold">
                G
              </span>
              Continue with Google
            </AppButton>
          </div>
        )}
      </div>
    </AuthSplitLayout>
  );
}
