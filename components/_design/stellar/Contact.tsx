import { useRef, useState, useContext, useEffect, type FormEvent } from "react";
import { Arrow, ContactOpen } from "./Layout";
import { landingDefaults, type LandingCopy, type SiteCopy } from "@/lib/siteCopy";
import styles from "./Portfolio.module.css";

const fallbackAddress = landingDefaults.email;

export function Contact({
  direct,
  landing = landingDefaults,
  site,
}: {
  direct: boolean;
  landing?: LandingCopy;
  site?: SiteCopy;
}) {
  const address = landing.email || fallbackAddress;
  const mail = "mailto:" + address;
  const githubUrl = site?.githubUrl || "https://github.com/joshrlowe";
  const linkedinUrl = site?.linkedinUrl || "https://www.linkedin.com/in/joshrlowe";
  const dialog = useRef<HTMLDialogElement>(null);
  const setOpen = useContext(ContactOpen);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed" | "draft">("idle");
  const [copy, setCopy] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => setOpen(false), [setOpen]);
  useEffect(() => {
    if (!copy) return;
    const timer = setTimeout(() => setCopy(""), 2500);
    return () => clearTimeout(timer);
  }, [copy]);
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setCopy("Email copied");
    } catch {
      setCopy(address);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (![data.name, data.message].every((value) => String(value).trim())) {
      setError("Please enter your name and message.");
      return;
    }
    setError("");
    const href =
      mail +
      "?subject=" +
      encodeURIComponent("Portfolio inquiry from " + data.name) +
      "&body=" +
      encodeURIComponent(data.message + "\n\n" + data.name + "\n" + data.email);
    setDraft(href);
    if (!direct) {
      setStatus("draft");
      window.location.href = href;
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/contact/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (response.status === 400) {
        setStatus("idle");
        setError("Please check your name, email and message.");
        return;
      }
      if (!response.ok || !(await response.json()).ok) throw new Error();
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <section id="contact" aria-labelledby="hello" className={styles.contact}>
      <h2 id="hello">{landing.contactHeading}</h2>
      <p>{landing.contactPrompt}</p>
      <button
        type="button"
        className={styles.action}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        {landing.sendLabel} <Arrow />
      </button>
      <div className={styles.methods}>
        <div>
          <a href={mail} title={address}>
            Email <Arrow />
          </a>
          <button
            type="button"
            aria-label="Copy email address"
            title={"Copy " + address}
            onClick={copyAddress}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <rect x="8" y="8" width="13" height="13" rx="2" />
              <path d="M16 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1" />
            </svg>
          </button>
          <span role="status">{copy}</span>
        </div>
        <a href={linkedinUrl}>
          {site?.linkedinLabel || "LinkedIn"} <Arrow />
        </a>
        <a href={githubUrl}>
          {site?.githubLabel || "GitHub"} <Arrow />
        </a>
      </div>
      <div className={styles.foot}>
        <a href={mail}>{address}</a>
        <a href="#home" className={styles.scroll}>
          Back to top <Arrow direction="up" />
        </a>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="message-title"
        className={styles.reader}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onClose={() => {
          setOpen(false);
          if (status !== "sending") setStatus("idle");
          setError("");
        }}
      >
        <div>
          <button
            type="button"
            className={styles.close}
            aria-label="Close message form"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
          <h2 id="message-title">{status === "sent" ? "Message sent" : "Send a message"}</h2>
          {status === "sent" ? (
            <p role="status">Thanks for getting in touch.</p>
          ) : (
            <form onSubmit={submit}>
              <label>
                Your name
                <input name="name" autoComplete="name" maxLength={100} required />
              </label>
              <label>
                Email address
                <input name="email" autoComplete="email" maxLength={254} type="email" required />
              </label>
              <label hidden>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
              <label>
                Message
                <textarea name="message" maxLength={2000} rows={4} required />
              </label>
              {!direct && (
                <p>This preview opens a draft in your email app. Send it there to reach me.</p>
              )}
              {error && <p role="alert">{error}</p>}
              {status === "failed" && (
                <p role="alert">
                  Delivery failed. <a href={draft}>Continue in your email app</a>
                </p>
              )}
              {status === "draft" && (
                <p role="status">If your email app didn’t open, write to {address}.</p>
              )}
              <button className={styles.action} disabled={status === "sending"}>
                {!direct ? "Open email draft" : status === "sending" ? "Sending…" : "Send message"}{" "}
                <Arrow />
              </button>
            </form>
          )}
        </div>
      </dialog>
    </section>
  );
}
