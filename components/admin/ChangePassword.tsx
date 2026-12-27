import { useRef, useState, type FormEvent } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/router";
import { maximumPasswordBytes, minimumPasswordLength, passwordError } from "@/lib/auth/password";
import { adminStyles, Button, Field, TextInput } from "./ui";

export default function ChangePassword({ email }: { email: string }) {
  const router = useRouter();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);

  function close() {
    setOpen(false);
    setError("");
    setVisible(false);
    trigger.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = data.get("currentPassword");
    const newPassword = data.get("newPassword");
    const confirmPassword = data.get("confirmPassword");
    const problem = passwordError(currentPassword, newPassword, confirmPassword);
    if (problem) {
      setError(problem);
      return;
    }

    setPending(true);
    setError("");
    try {
      const result = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
        redirect: "manual",
      });
      const expired = result.status === 401 || result.type === "opaqueredirect";
      if (!expired && result.status !== 204) {
        const message = await result.json().catch(() => null);
        setError(message?.error || "Couldn’t change your password. Please try again.");
        return;
      }
      form.reset();
      // The database change already invalidated the session, even if cookie cleanup fails.
      await signOut({ redirect: false }).catch(() => undefined);
      await router.replace(expired ? "/admin/login" : "/admin/login?passwordChanged=1");
    } catch {
      setError("Couldn’t confirm the change. Check your connection and try signing in again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={adminStyles.buttonSecondary}
        aria-expanded={open}
        aria-controls={open ? "password-form" : undefined}
        disabled={pending}
        onClick={() => (open ? close() : setOpen(true))}
      >
        Change password
      </button>
      {open && (
        <form
          id="password-form"
          aria-label="Change password"
          className="mt-2 min-w-0 basis-full border-t border-[var(--color-border)] pt-5"
          method="post"
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !pending) close();
          }}
        >
          <fieldset disabled={pending} className="min-w-0 max-w-md space-y-4">
            <input type="hidden" name="username" autoComplete="username" value={email} />
            <Field label="Current password">
              <TextInput
                name="currentPassword"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                required
              />
            </Field>
            <div>
              <Field label="New password">
                <TextInput
                  name="newPassword"
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  aria-describedby="password-hint"
                  required
                />
              </Field>
              <p id="password-hint" className="mt-1 text-sm text-[var(--color-text-muted)]">
                Use at least {minimumPasswordLength} characters and no more than{" "}
                {maximumPasswordBytes} bytes.
              </p>
            </div>
            <Field label="Confirm new password">
              <TextInput
                name="confirmPassword"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                required
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
              />
              Show passwords
            </label>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Saving signs you out on all devices. Sign back in with your new password.
            </p>
            {error && (
              <p role="alert" className="text-sm text-red-300">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit">{pending ? "Saving…" : "Save password"}</Button>
              <Button type="button" variant="secondary" onClick={close}>
                Cancel
              </Button>
            </div>
          </fieldset>
        </form>
      )}
    </>
  );
}
