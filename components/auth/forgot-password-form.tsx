"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSignIn } from "@clerk/nextjs";

import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { AuthMessage } from "@/components/auth/auth-message";
import { Field } from "@/components/auth/field";
import { OneTimeCodeInput } from "@/components/auth/one-time-code-input";
import { AFTER_SIGN_IN_PATH, SIGN_IN_PATH } from "@/lib/auth-routes";
import { authErrorMessage } from "@/lib/auth-errors";

export function ForgotPasswordForm() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fetchStatus === "fetching") return;
    setError("");
    setBusy(true);
    try {
      if (step === "email") {
        const { error: createError } = await signIn.create({
          identifier: email,
        });
        if (!createError) await signIn.resetPasswordEmailCode.sendCode();
        setMessage(
          "If an account matches that email, a reset code will be sent.",
        );
        setStep("code");
      } else if (step === "code") {
        const { error: verifyError } =
          await signIn.resetPasswordEmailCode.verifyCode({ code });
        if (verifyError) {
          setError("That code could not be verified. Check it and try again.");
          return;
        }
        setStep("password");
        setMessage("");
      } else {
        if (password !== confirmation) {
          setError("Those passwords don't match.");
          return;
        }
        const { error: passwordError } =
          await signIn.resetPasswordEmailCode.submitPassword({
            password,
            signOutOfOtherSessions: true,
          });
        if (passwordError) {
          setError(
            authErrorMessage(
              passwordError,
              "We couldn't update your password. Try again.",
            ),
          );
          return;
        }
        if (signIn.status === "complete") {
          const { error: finalizeError } = await signIn.finalize({
            navigate: ({ decorateUrl }) =>
              router.replace(decorateUrl(AFTER_SIGN_IN_PATH)),
          });
          if (finalizeError)
            setError(
              authErrorMessage(
                finalizeError,
                "Your password was updated. Sign in to continue.",
              ),
            );
        } else {
          router.replace(SIGN_IN_PATH);
        }
      }
    } catch (cause) {
      setError(
        authErrorMessage(
          cause,
          "We couldn't complete that step. Check your details and try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <p className="text-center text-sm text-muted-foreground lg:text-left">
      <Link
        className="font-semibold text-rust hover:underline"
        href={SIGN_IN_PATH}
      >
        Back to sign in
      </Link>
    </p>
  );
  const submitLabel =
    step === "email"
      ? "Send reset code"
      : step === "code"
        ? "Verify code"
        : "Update password";

  return (
    <AuthSplitLayout footer={footer}>
      <div className="space-y-6">
        <div className="space-y-4">
          <Pill>ACCOUNT RECOVERY</Pill>
          <h1 className="font-display text-[54px] leading-[0.98] tracking-[-0.04em]">
            Reset your <span className="text-rust">password.</span>
          </h1>
          <p className="text-lg leading-7 text-muted-foreground">
            {step === "email"
              ? "Enter your account email and we’ll send a reset code."
              : step === "code"
                ? "Enter the code sent to your email."
                : "Choose a new password for your account."}
          </p>
        </div>
        <form className="space-y-5" onSubmit={submit}>
          {step === "email" ? (
            <Field
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          ) : null}
          {step === "code" ? (
            <OneTimeCodeInput
              value={code}
              onChange={setCode}
              error={Boolean(error)}
            />
          ) : null}
          {step === "password" ? (
            <>
              <Field
                id="new-password"
                label="New password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Field
                id="confirm-password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </>
          ) : null}
          {message ? (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {message}
            </p>
          ) : null}
          {error ? <AuthMessage>{error}</AuthMessage> : null}
          <AppButton
            className="w-full"
            disabled={
              busy ||
              fetchStatus === "fetching" ||
              (step === "code" && code.length !== 6)
            }
            type="submit"
            arrow
          >
            {busy ? "Please wait…" : submitLabel}
          </AppButton>
        </form>
      </div>
    </AuthSplitLayout>
  );
}
