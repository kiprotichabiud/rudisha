"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSignUp } from "@clerk/nextjs";

import { AppButton } from "@/components/brand/app-button";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { Logo } from "@/components/brand/logo";
import { Pill } from "@/components/brand/pill";
import { AuthMessage } from "@/components/auth/auth-message";
import { OneTimeCodeInput } from "@/components/auth/one-time-code-input";
import { StepBars } from "@/components/auth/step-bars";
import { AFTER_SIGN_UP_PATH, SIGN_UP_PATH } from "@/lib/auth-routes";
import { authErrorMessage } from "@/lib/auth-errors";

const RESEND_COOLDOWN_SECONDS = 30;

export function VerifyEmailForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [secondsRemaining, setSecondsRemaining] = useState(
    RESEND_COOLDOWN_SECONDS,
  );
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (fetchStatus === "fetching") return;
    const hasPendingEmailVerification = Boolean(
      signUp?.id &&
      signUp.status === "missing_requirements" &&
      signUp.emailAddress &&
      signUp.unverifiedFields.includes("email_address"),
    );
    if (!hasPendingEmailVerification) router.replace(SIGN_UP_PATH);
  }, [fetchStatus, router, signUp]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(
      () => setSecondsRemaining((remaining) => remaining - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signUp || code.length !== 6) return;
    setFormError("");
    setIsSubmitting(true);

    try {
      const { error } = await signUp.verifications.verifyEmailCode({ code });
      if (error) {
        setFormError(
          authErrorMessage(
            error,
            "That code isn't right. Check it and try again.",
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
              "Your email is verified, but we couldn't finish signing you in.",
            ),
          );
        }
      } else {
        setFormError(
          "We couldn't finish verifying your email. Try the code again.",
        );
      }
    } catch (error) {
      setFormError(
        authErrorMessage(
          error,
          "That code isn't right. Check it and try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resendCode() {
    if (!signUp || secondsRemaining > 0 || fetchStatus === "fetching") return;
    setFormError("");

    try {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) {
        setFormError(
          authErrorMessage(error, "We couldn't resend the code. Try again."),
        );
        return;
      }
      setCode("");
      setSecondsRemaining(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setFormError(
        authErrorMessage(error, "We couldn't resend the code. Try again."),
      );
    }
  }

  const isBusy = isSubmitting || fetchStatus === "fetching";
  const codeError = errors.fields.code?.message;
  const message = formError || codeError || errors.global?.[0]?.message || "";
  const formattedTimer = `0:${String(secondsRemaining).padStart(2, "0")}`;

  if (!signUp?.emailAddress) {
    return (
      <main
        className="grid min-h-screen place-items-center bg-background"
        aria-busy="true"
      >
        <LoadingSpinner label="Loading email verification" className="size-8" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="mx-auto flex h-[92px] w-full max-w-[1600px] items-center justify-between px-5 sm:px-8 xl:px-20">
        <Logo />
        <a
          className="text-sm text-muted-foreground hover:text-foreground"
          href="mailto:support@rudisha.app"
        >
          Need help?{" "}
          <span className="underline underline-offset-4">
            support@rudisha.app
          </span>
        </a>
      </header>
      <section className="mx-auto flex w-full max-w-[760px] flex-col items-center px-5 pb-16 pt-10 text-center sm:px-8 sm:pt-16">
        <StepBars currentStep={2} />
        <Pill className="mt-10">STEP 2 OF 3 · VERIFY EMAIL</Pill>
        <h1 className="mt-6 font-display text-6xl leading-[0.98] tracking-[-0.04em] sm:text-[76px]">
          Check your <span className="text-rust">inbox.</span>
        </h1>
        <p className="mt-6 text-lg leading-7 text-muted-foreground">
          We sent a 6-digit code to{" "}
          <span className="font-semibold text-foreground">
            {signUp.emailAddress}
          </span>
          .
          <br />
          It expires in 10 minutes.
        </p>

        <form
          className="mt-10 flex w-full flex-col items-center gap-6"
          onSubmit={verifyCode}
        >
          <OneTimeCodeInput
            disabled={isBusy}
            error={Boolean(codeError || formError)}
            onChange={setCode}
            value={code}
          />
          {message ? <AuthMessage>{message}</AuthMessage> : null}
          <AppButton
            className="w-full max-w-[420px]"
            disabled={isBusy || code.length !== 6}
            type="submit"
            variant="dark"
            arrow
          >
            {isBusy ? "Verifying…" : "Verify and continue"}
          </AppButton>
        </form>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <button
            className="font-mono text-xs tracking-[0.08em] text-muted-foreground disabled:cursor-not-allowed"
            disabled={secondsRemaining > 0 || isBusy}
            onClick={resendCode}
            type="button"
          >
            {secondsRemaining > 0
              ? `RESEND CODE IN ${formattedTimer}`
              : "RESEND CODE"}
          </button>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-border" />
          <Link
            className="text-sm font-semibold text-rust hover:underline"
            href={SIGN_UP_PATH}
          >
            Wrong email? Edit
          </Link>
        </div>
      </section>
    </main>
  );
}
