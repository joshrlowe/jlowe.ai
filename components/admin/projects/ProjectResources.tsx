import { useRef, useState, type ChangeEvent } from "react";
import { type Resource, webUrl } from "@/lib/projectContent";
import { uploadProjectFile } from "@/lib/projectUpload";
import { adminStyles } from "../shared";

export function ProjectResources({
  papers,
  references,
  onChange,
  onBusy,
}: {
  papers: Resource[];
  references: Resource[];
  onChange: (field: "papers" | "references", entries: Resource[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  async function attach(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.type !== "application/pdf") return setError("Choose a PDF file.");
    setProgress(0);
    setError("");
    onBusy(true);
    try {
      const url = await uploadProjectFile(file, setProgress);
      onChange("papers", [
        ...papers,
        { title: file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "), url },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally {
      setProgress(null);
      onBusy(false);
    }
  }
  return (
    <>
      {(["papers", "references"] as const).map((field) => {
        const pdf = field === "papers";
        const entries = pdf ? papers : references;
        const noun = pdf ? "Paper" : "Reference";
        return (
          <fieldset
            key={field}
            className="space-y-3 rounded-xl border border-[var(--color-border)] p-4"
          >
            <legend className={adminStyles.label}>{pdf ? "Papers" : "References"}</legend>
            {pdf && (
              <p className="text-sm text-[var(--color-text-muted)]">
                The first paper is the main reading link. Uploaded files are public to anyone with
                the URL, including files added to drafts. Maximum 25 MiB per PDF.
              </p>
            )}
            {entries.map((entry, index) => {
              const edit = (changes: Partial<Resource>) =>
                onChange(
                  field,
                  entries.map((item, i) => (i === index ? { ...item, ...changes } : item))
                );
              const url = webUrl(entry.url);
              return (
                <div key={index} className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label={noun + " title " + (index + 1)}
                    required
                    value={entry.title}
                    placeholder={noun + " title"}
                    onChange={(e) => edit({ title: e.target.value })}
                    className={adminStyles.input + " flex-1 min-w-[165px]"}
                  />
                  <input
                    aria-label={noun + " URL " + (index + 1)}
                    type="url"
                    required
                    value={entry.url}
                    placeholder="https://"
                    onChange={(e) => edit({ url: e.target.value })}
                    className={adminStyles.input + " flex-1 min-w-[165px]"}
                  />
                  {url && (
                    <a className="underline" href={url} target="_blank" rel="noreferrer">
                      View
                    </a>
                  )}
                  {index > 0 && pdf && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange(field, [entry, ...entries.filter((_, i) => i !== index)])
                      }
                    >
                      Make primary
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-red-400"
                    onClick={() =>
                      onChange(
                        field,
                        entries.filter((_, i) => i !== index)
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-3">
              {pdf && (
                <>
                  <input
                    aria-label="Paper file"
                    type="file"
                    ref={fileInput}
                    accept="application/pdf"
                    onChange={attach}
                    hidden
                  />
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className={adminStyles.buttonSecondary}
                  >
                    {progress === null ? "Upload PDF" : "Uploading " + progress + "%"}
                  </button>
                </>
              )}
              <button
                type="button"
                className={adminStyles.buttonSecondary}
                onClick={() => onChange(field, [...entries, { title: "", url: "" }])}
              >
                {pdf ? "Add PDF link" : "Add reference"}
              </button>
            </div>
            {pdf && error && (
              <p role="alert" className="text-red-400">
                {error}
              </p>
            )}
          </fieldset>
        );
      })}
    </>
  );
}
