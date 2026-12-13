import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useToast } from "./ToastProvider";
import { adminStyles } from "./ui";
import { copyDefaults, withDefaults, type CopyKey } from "@/lib/siteCopy";

interface CopySectionProps {
  pageKey: CopyKey;
  onError: (message: string) => void;
}

type Row = Record<string, string>;

function labelFor(key: string) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}

function blankRow(sample: Row): Row {
  return Object.fromEntries(Object.keys(sample).map((key) => [key, ""]));
}

export default function CopySection({ pageKey, onError }: CopySectionProps) {
  const { showToast } = useToast();
  const defaults = copyDefaults[pageKey];
  const [content, setContent] = useState<Record<string, unknown>>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/page-content?pageKey=${pageKey}`);
      const data = await response.json();
      setContent(withDefaults(defaults, data.content));
    } catch {
      onError("Failed to load this section");
    } finally {
      setLoading(false);
    }
  }, [defaults, onError, pageKey]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/admin/page-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageKey, content }),
      });
      if (!response.ok) throw new Error("Failed to save");
      showToast("Saved", "success");
    } catch {
      showToast("Failed to save", "error");
      onError("Failed to save this section");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-8 text-sm text-[var(--color-text-muted)]">Loading…</div>;
  }

  const setField = (key: string, value: unknown) =>
    setContent((current) => ({ ...current, [key]: value }));

  return (
    <form onSubmit={save} className="space-y-5">
      {pageKey === "landing" && (
        <Link href="/admin/projects" className="underline">
          Manage selected projects and carousel order
        </Link>
      )}
      {Object.entries(defaults).map(([key, sample]) => {
        if (Array.isArray(sample) && sample[0] && typeof sample[0] === "object") {
          const rows = (content[key] as Row[]) || [];
          const fields = Object.keys(sample[0] as Row);
          return (
            <fieldset key={key} className="space-y-3">
              <legend className={adminStyles.label}>{labelFor(key)}</legend>
              {rows.map((row, index) => (
                <div
                  key={index}
                  className="space-y-2 rounded-lg border border-[var(--color-border)] p-3"
                >
                  {fields.map((field) => (
                    <label key={field} className="block">
                      <span className={adminStyles.labelSmall}>{labelFor(field)}</span>
                      {field === "body" ? (
                        <textarea
                          className={`${adminStyles.input} min-h-24`}
                          value={row[field] || ""}
                          onChange={(event) => {
                            const next = rows.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, [field]: event.target.value } : item
                            );
                            setField(key, next);
                          }}
                        />
                      ) : (
                        <input
                          className={adminStyles.input}
                          value={row[field] || ""}
                          onChange={(event) => {
                            const next = rows.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, [field]: event.target.value } : item
                            );
                            setField(key, next);
                          }}
                        />
                      )}
                    </label>
                  ))}
                  <button
                    type="button"
                    className={adminStyles.buttonDangerOutline}
                    onClick={() =>
                      setField(
                        key,
                        rows.filter((_, itemIndex) => itemIndex !== index)
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={adminStyles.buttonSecondary}
                onClick={() => setField(key, [...rows, blankRow(sample[0] as Row)])}
              >
                Add {labelFor(key).replace(/s$/, "")}
              </button>
            </fieldset>
          );
        }

        if (typeof sample !== "string") return null;
        const value = typeof content[key] === "string" ? (content[key] as string) : sample;
        const long = sample.length > 80;
        return (
          <label key={key} className="block">
            <span className={adminStyles.label}>{labelFor(key)}</span>
            {long ? (
              <textarea
                className={`${adminStyles.input} min-h-28`}
                value={value}
                onChange={(event) => setField(key, event.target.value)}
              />
            ) : (
              <input
                className={adminStyles.input}
                value={value}
                onChange={(event) => setField(key, event.target.value)}
              />
            )}
          </label>
        );
      })}
      <button type="submit" className={adminStyles.buttonPrimary} disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
