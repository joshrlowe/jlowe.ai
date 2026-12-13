import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

const control =
  "w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-darker)] px-4 py-3 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] transition-colors focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/40 disabled:cursor-not-allowed disabled:opacity-50";

export const adminStyles = {
  input: control,
  inputSmall: control.replace("py-3", "py-2"),
  label: "mb-2 block text-sm font-medium text-[var(--color-text-primary)]",
  labelSmall: "mb-1 block text-sm font-medium text-[var(--color-text-primary)]",
  card: "rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-6",
  cardHover:
    "rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-6 transition-colors hover:border-[var(--color-primary)]",
  buttonPrimary:
    "inline-flex items-center justify-center rounded-lg bg-[var(--color-primary)] px-5 py-2.5 font-semibold text-[#03060c] transition-colors hover:bg-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-50",
  buttonSecondary:
    "inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] px-5 py-2.5 text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-50",
  buttonOutline:
    "inline-flex items-center justify-center rounded-lg border border-[var(--color-primary)] px-4 py-2 text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)] hover:text-[#03060c] disabled:cursor-not-allowed disabled:opacity-50",
  buttonDanger:
    "inline-flex items-center justify-center rounded-lg bg-red-500/15 px-3 py-2 text-red-300 transition-colors hover:bg-red-500/25",
  buttonDangerOutline:
    "inline-flex items-center justify-center rounded-lg border border-red-500/30 px-3 py-1 text-sm text-red-300 transition-colors hover:bg-red-500/10",
  tag: "inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)]/10 px-2 py-1 text-sm text-[var(--color-primary)]",
  flexCenter: "flex items-center justify-center",
  spacingY4: "space-y-4",
  spacingY6: "space-y-6",
  tabActive: "rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[#03060c]",
  tabInactive:
    "rounded-lg bg-[var(--color-bg-darker)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]",
} as const;

export { pageLeadClass, pageTitleClass } from "@/components/chrome";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger";

const buttonClass: Record<ButtonVariant, string> = {
  primary: adminStyles.buttonPrimary,
  secondary: adminStyles.buttonSecondary,
  outline: adminStyles.buttonOutline,
  danger: adminStyles.buttonDanger,
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button className={`${buttonClass[variant]} ${className}`} {...props} />;
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className={adminStyles.label}>{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-sm text-[var(--color-text-muted)]">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={adminStyles.input} {...props} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${adminStyles.input} min-h-28`} {...props} />;
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`${adminStyles.card} ${className}`}>{children}</section>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-[var(--color-text-muted)]">{children}</p>;
}
