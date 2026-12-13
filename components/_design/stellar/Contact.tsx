import { useRef, useState, useContext, useEffect, type FormEvent } from "react";
import { Arrow, BackToTop, ContactOpen } from "./Layout";
import { landingDefaults, type LandingCopy } from "@/lib/siteCopy";
import styles from "./Portfolio.module.css";

export function Contact({ landing = landingDefaults }: { landing?: LandingCopy }) {
  const address = landing.email || landingDefaults.email;
  const dialog = useRef<HTMLDialogElement>(null);
  const setOpen = useContext(ContactOpen);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [copy, setCopy] = useState("");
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
    setStatus("sending");
    try {
      const response = await fetch("/api/contact/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (response.status === 429) {
        setStatus("idle");
        setError("Too many messages. Please try again later.");
        return;
      }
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
          <a href={"mailto:" + address}>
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
      </div>
      <div className={styles.foot}>
        <BackToTop />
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
          <h2 id="message-title">{status === "sent" ? "Message sent" : landing.sendLabel}</h2>
          {status === "sent" ? (
            <p role="status">Thanks for writing. Your message is on its way.</p>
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
              {error && <p role="alert">{error}</p>}
              {status === "failed" && (
                <p role="alert">Your message couldn’t be sent. Try again or email {address}.</p>
              )}
              <button className={styles.action} disabled={status === "sending"}>
                {status === "sending" ? "Sending…" : "Send message"} <Arrow />
              </button>
            </form>
          )}
        </div>
      </dialog>
    </section>
  );
}
