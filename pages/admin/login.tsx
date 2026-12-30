import { FormEvent, useState, useEffect } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/router";
import { Button, Card, Field, TextInput } from "@/components/admin/ui";
import RecoverPassword from "@/components/admin/RecoverPassword";

export default function AdminLogin() {
  const router = useRouter();
  const { status } = useSession();
  const nextPath =
    typeof router.query?.callbackUrl === "string" &&
    router.query.callbackUrl.startsWith("/") &&
    !router.query.callbackUrl.startsWith("//")
      ? router.query.callbackUrl
      : "/admin/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (status === "authenticated") {
      router.replace(nextPath);
    }
  }, [status, router, nextPath]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        email,
        password,
        ...(code && { code }),
      });

      if (result?.error) {
        setError(result.error);
      } else {
        router.push(nextPath);
      }
    } catch (_err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking session
  if (status === "loading" || status === "authenticated") {
    return (
      <div className="admin-aurora min-h-screen bg-[var(--color-bg-dark)] flex items-center justify-center p-4">
        <div className="w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="admin-aurora min-h-screen bg-[var(--color-bg-dark)] flex items-center justify-center p-4 font-[family-name:var(--font-manrope)]">
      <div className="w-full max-w-[28rem]">
        <Card className="p-8 sm:p-10">
          <h1 className="mb-8 text-center font-heading text-3xl tracking-[-0.035em] text-[var(--color-primary)] sm:text-4xl">
            {recovering ? "Recover password" : "Admin login"}
          </h1>

          {recovering ? (
            <RecoverPassword
              onClose={(changed) => {
                setRecovered(changed);
                setRecovering(false);
              }}
            />
          ) : (
            <>
              {router.query?.enrolled === "1" && !error && !recovered && (
                <p role="status" className="mb-6 text-sm">
                  Authenticator enabled. Wait for the next code before signing in.
                </p>
              )}
              {(router.query?.passwordChanged === "1" || recovered) && !error && (
                <p role="status" className="mb-6 text-sm text-[var(--color-text-secondary)]">
                  Password changed. Sign in with your new password.
                  {recovered && " Use a fresh authenticator code."}
                </p>
              )}

              {error && (
                <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <Field label="Email">
                  <TextInput
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                    placeholder="admin@example.com"
                  />
                </Field>

                <Field label="Password">
                  <TextInput
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </Field>

                <Field
                  label="Authenticator or recovery code"
                  hint="Only if two-step verification is enabled."
                >
                  <TextInput
                    name="code"
                    type="password"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={loading}
                  />
                </Field>
                <Button type="submit" disabled={loading} className="mt-2 w-full">
                  {loading ? "Logging in…" : "Login"}
                </Button>
              </form>
              <button
                type="button"
                className="mt-4 w-full text-sm text-[var(--color-primary)] underline"
                disabled={loading}
                onClick={() => {
                  setRecovering(true);
                  setError("");
                  setCode("");
                  setPassword("");
                }}
              >
                Forgot password?
              </button>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
