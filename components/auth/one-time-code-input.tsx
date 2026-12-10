"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

interface OneTimeCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  errorMessageId?: string;
  label?: string;
  disabled?: boolean;
}

const CODE_LENGTH = 6;

export function OneTimeCodeInput({
  value,
  onChange,
  error = false,
  errorMessageId,
  label = "6-digit verification code",
  disabled = false,
}: OneTimeCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function updateFromPaste(
    event: ClipboardEvent<HTMLInputElement>,
    index: number,
  ) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;

    const nextValue =
      pasted.length >= CODE_LENGTH
        ? pasted.slice(0, CODE_LENGTH)
        : `${value.slice(0, index)}${pasted}${value.slice(index + pasted.length)}`.slice(
            0,
            CODE_LENGTH,
          );
    onChange(nextValue);
    inputRefs.current[Math.min(nextValue.length, CODE_LENGTH - 1)]?.focus();
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) {
    if (event.key === "Backspace") {
      if (value[index]) {
        onChange(`${value.slice(0, index)}${value.slice(index + 1)}`);
      } else if (index > 0) {
        onChange(`${value.slice(0, index - 1)}${value.slice(index)}`);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  return (
    <fieldset
      className="min-w-0"
      aria-invalid={error}
      aria-describedby={errorMessageId}
    >
      <legend className="sr-only">{label}</legend>
      <div className="flex justify-center gap-2 sm:gap-3">
        {Array.from({ length: CODE_LENGTH }, (_, index) => {
          const digit = value[index] ?? "";
          const inputId = `one-time-code-${index}`;

          return (
            <input
              key={inputId}
              ref={(element) => {
                inputRefs.current[index] = element;
              }}
              id={inputId}
              aria-label={`${label}, digit ${index + 1} of ${CODE_LENGTH}`}
              aria-invalid={error}
              aria-describedby={errorMessageId}
              autoComplete="one-time-code"
              disabled={disabled}
              inputMode="numeric"
              maxLength={1}
              pattern="[0-9]*"
              type="text"
              value={digit}
              onChange={(event) => {
                const nextDigit = event.currentTarget.value
                  .replace(/\D/g, "")
                  .slice(-1);
                const nextValue =
                  `${value.slice(0, index)}${nextDigit}${value.slice(index + 1)}`.slice(
                    0,
                    CODE_LENGTH,
                  );
                onChange(nextValue);
                if (nextDigit && index < CODE_LENGTH - 1) {
                  inputRefs.current[index + 1]?.focus();
                }
              }}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onPaste={(event) => updateFromPaste(event, index)}
              className={`h-[72px] w-10 rounded-[20px] border bg-card text-center font-display text-[32px] text-foreground outline-none transition-[border-width,border-color] focus:border-[3px] focus:border-primary sm:h-[92px] sm:w-[76px] sm:text-[44px] ${
                error ? "border-destructive" : "border-border"
              }`}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
