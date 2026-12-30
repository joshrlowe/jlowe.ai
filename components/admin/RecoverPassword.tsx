import { useState, type FormEvent } from "react";
import { newPasswordError, minimumPasswordLength, maximumPasswordBytes } from "@/lib/auth/password";
import { Button, Field, TextInput } from "./ui";

export default function RecoverPassword({ onClose }: { onClose: (changed: boolean) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const problem = newPasswordError(fields.newPassword, fields.confirmation);
    if (problem) {
      setError(problem);
      return;
    }
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        body: JSON.stringify(fields),
      });
      if (res.status === 204) {
        onClose(true);
        return;
      }
      setError((await res.json()).error || "Could not reset your password.");
    } catch {
      setError("Check your connection and try signing in again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={recover} aria-label="Recover password">
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <p className="text-sm">
          Use your authenticator and one unused recovery code. If you lost your phone, sign in with
          your password and a recovery code instead.
        </p>
        <Field label="Email">
          <TextInput name="email" type="email" autoComplete="username" required />
        </Field>
        <Field label="Authenticator code">
          <TextInput
            name="code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
            required
          />
        </Field>
        <Field label="Recovery code">
          <TextInput name="backup" type="password" autoComplete="off" required />
        </Field>
        <Field label="New password">
          <TextInput name="newPassword" type="password" autoComplete="new-password" required />
        </Field>
        <p className="text-sm">
          Use at least {minimumPasswordLength} characters and no more than {maximumPasswordBytes}{" "}
          bytes.
        </p>
        <Field label="Confirm new password">
          <TextInput name="confirmation" type="password" autoComplete="new-password" required />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full">
          {pending ? "Saving…" : "Reset password"}
        </Button>
        <Button type="button" className="w-full" variant="secondary" onClick={() => onClose(false)}>
          Back to login
        </Button>
      </fieldset>
    </form>
  );
}
