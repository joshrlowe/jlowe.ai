import { useState, type FormEvent } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/router";
import { QRCodeSVG } from "qrcode.react";
import { Button, Field, TextInput } from "./ui";

type Enrollment = { uri: string; seed: string; codes: string[]; challenge: string };

export default function Authenticator() {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [setup, setSetup] = useState<Enrollment>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(
    action: "status" | "start" | "confirm",
    event?: FormEvent<HTMLFormElement>
  ) {
    event?.preventDefault();
    if (pending) return;
    const form = event?.currentTarget;
    const inputs = form ? Object.fromEntries(new FormData(form)) : {};
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/admin/mfa", {
        method: "POST",
        redirect: "manual",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...inputs, challenge: setup?.challenge }),
      });
      if (response.status === 401 || response.type === "opaqueredirect") {
        setSetup(undefined);
        await router.replace("/admin/login");
        return;
      }
      if (response.status === 204) {
        setSetup(undefined);
        form?.reset();
        await signOut({ redirect: false }).catch(() => undefined);
        await router.replace("/admin/login?enrolled=1");
        return;
      }
      const data = await response.json();
      if (!response.ok) setError(data.error || "Could not update the authenticator.");
      else if (action === "status") {
        setEnabled(data.enabled);
        setOpen(true);
      } else setSetup(data);
    } catch {
      setError("Could not confirm setup. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  function close() {
    setError("");
    setSetup(undefined);
    setOpen(false);
  }

  return (
    <>
      <Button
        variant="secondary"
        type="button"
        disabled={pending}
        aria-expanded={open}
        onClick={() => (open ? close() : submit("status"))}
      >
        Two-step verification
      </Button>
      {open && (
        <section
          aria-label="Two-step verification"
          className="min-w-0 basis-full border-t border-[var(--color-border)] pt-5"
        >
          <div className="max-w-lg space-y-4 text-sm text-[var(--color-text-secondary)]">
            {!setup ? (
              <>
                <h3 className="font-semibold text-[var(--color-text-primary)]">
                  Authenticator {enabled ? "enabled" : "not set up"}
                </h3>
                <p>
                  {enabled
                    ? "Replacing your authenticator invalidates the previous app and recovery codes. Sign in again first if it’s been more than five minutes."
                    : "Add a verification code from an authenticator app each time you sign in."}
                </p>
                <Button type="button" disabled={pending} onClick={() => submit("start")}>
                  {enabled ? "Replace authenticator" : "Set up authenticator"}
                </Button>
              </>
            ) : (
              <form
                onSubmit={(event) => submit("confirm", event)}
                aria-label="Set up authenticator"
              >
                <fieldset disabled={pending} className="min-w-0 space-y-4">
                  <p>Scan this QR code in your authenticator app. Setup expires in ten minutes.</p>
                  <QRCodeSVG
                    value={setup.uri}
                    size={192}
                    marginSize={4}
                    title="Authenticator setup QR code"
                  />
                  <details>
                    <summary className="cursor-pointer">Enter a setup key instead</summary>
                    <code className="break-all select-all">{setup.seed}</code>
                  </details>
                  <h3 className="font-semibold text-[var(--color-text-primary)]">
                    Save your recovery codes
                  </h3>
                  <p>
                    Store these single-use codes somewhere safe, separate from your phone. They
                    won’t appear again.
                  </p>
                  <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-black/30 p-3 text-xs select-all">
                    {setup.codes.join("\n")}
                  </pre>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" required />I saved my recovery codes
                  </label>
                  <Field label="Current password">
                    <TextInput
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      required
                    />
                  </Field>
                  <Field label="Code from the new app">
                    <TextInput
                      name="code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      autoComplete="one-time-code"
                      required
                    />
                  </Field>
                  <p>Saving signs you out on all devices. Use a fresh code to sign back in.</p>
                  <Button type="submit">{pending ? "Saving…" : "Enable authenticator"}</Button>
                  <Button className="ml-2" variant="secondary" type="button" onClick={close}>
                    Cancel
                  </Button>
                </fieldset>
              </form>
            )}
          </div>
        </section>
      )}
      {error && (
        <p role="alert" className="basis-full text-sm text-red-300">
          {error}
        </p>
      )}
    </>
  );
}
