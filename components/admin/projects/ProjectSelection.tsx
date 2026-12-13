import { useState } from "react";
import { imageUrl, projectImages } from "@/lib/projectContent";
import { defaultProjectSlugs, defaultSelection, featuredProjects } from "@/lib/projectSelection";
import { Modal, adminStyles } from "../shared";
import { useToast } from "../ToastProvider";

export interface SelectionProject {
  id: string;
  title: string;
  slug?: string;
  status?: string;
  featured?: boolean;
  featuredOrder?: number | null;
  startDate?: string | Date | null;
  images?: unknown;
  backgroundImage?: string | null;
}

function SelectionItem({ project, position }: { project: SelectionProject; position: number }) {
  const cover = projectImages(project.images)[0];
  const src = cover?.url ?? imageUrl(project.backgroundImage);
  return (
    <>
      <span className="font-mono text-sm text-[var(--color-primary)]">
        {String(position).padStart(2, "0")}
      </span>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="h-9 w-16 shrink-0 rounded object-cover"
          src={src}
          alt=""
          style={{ objectPosition: cover?.position }}
        />
      )}
      <span className="min-w-0 break-words text-sm font-medium">{project.title}</span>
    </>
  );
}

const moveButton =
  "h-10 w-10 rounded-lg text-lg hover:bg-[var(--color-bg-card)] disabled:opacity-30";
export function ProjectSelection({
  projects,
  onSaved,
}: {
  projects: SelectionProject[];
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<SelectionProject[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const published = projects
    .filter((project) => project.slug && project.status && project.status !== "Draft")
    .sort(
      (a, b) =>
        new Date(b.startDate ?? 0).getTime() - new Date(a.startDate ?? 0).getTime() ||
        a.id.localeCompare(b.id)
    );
  const selected = featuredProjects(published);
  const defaults = defaultSelection(published);
  const available = published
    .filter((p) => !draft?.some((x) => x.id === p.id))
    .sort((a, b) => a.title.localeCompare(b.title));
  const changed =
    draft && (draft.length !== selected.length || draft.some((p, i) => p.id !== selected[i].id));

  function move(index: number, delta: number) {
    if (!draft) return;
    const next = [...draft];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    setDraft(next);
  }
  async function save() {
    if (!draft || !changed || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/projects/selection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: draft.map((p) => p.id), previous: selected.map((p) => p.id) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.message || "Couldn’t save the selection. Try again.");
        return;
      }
      setDraft(null);
      showToast("Homepage selection saved", "success");
      onSaved();
    } catch {
      setError("Couldn’t save the selection. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section
      aria-label="Selected projects"
      className="space-y-4 border-b border-[var(--color-border)] pb-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Selected projects</h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            Homepage carousel in display order
          </p>
        </div>
        <button
          type="button"
          className={adminStyles.buttonSecondary}
          onClick={() => {
            setError("");
            setDraft(selected);
          }}
        >
          Edit selection
        </button>
      </div>
      {selected.length === 0 ? (
        <p className="text-sm">The homepage links directly to all projects.</p>
      ) : (
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {selected.map((p, i) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-lg bg-[var(--color-bg-darker)] p-3"
            >
              <SelectionItem project={p} position={i + 1} />
            </li>
          ))}
        </ol>
      )}
      <Modal
        isOpen={draft !== null}
        onClose={() => {
          if (!saving) setDraft(null);
        }}
        title="Edit selected projects"
        maxWidth="max-w-[42rem]"
      >
        {draft && (
          <fieldset disabled={saving} className="min-w-0 space-y-5">
            <p className="text-sm text-[var(--color-text-secondary)]">
              Choose published projects for the homepage. The first one appears when visitors
              arrive.
            </p>
            <ol aria-label="Carousel order" className="space-y-2" aria-live="polite">
              {draft.map((p, i) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--color-bg-darker)] p-2"
                >
                  <div className="flex min-w-0 grow basis-48 items-center gap-3">
                    <SelectionItem project={p} position={i + 1} />
                  </div>
                  <div className="ml-auto flex items-center">
                    <button
                      type="button"
                      className={moveButton}
                      disabled={i === 0}
                      aria-label={"Move " + p.title + " up"}
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={moveButton}
                      disabled={i === draft.length - 1}
                      aria-label={"Move " + p.title + " down"}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="min-h-10 px-2 text-sm text-red-300"
                      aria-label={"Remove " + p.title}
                      onClick={() => setDraft(draft.filter((row) => row.id !== p.id))}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            {draft.length === 0 && (
              <p className="text-sm">
                Saving an empty selection hides the carousel and keeps the link to all projects.
              </p>
            )}
            {available.length > 0 && (
              <select
                className={adminStyles.input}
                aria-label="Add a project"
                value=""
                onChange={(event) => {
                  const next = available.find((p) => p.id === event.target.value);
                  if (next) setDraft([...draft, next]);
                }}
              >
                <option value="" disabled>
                  Add a project…
                </option>
                {available.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}
            {error && (
              <p role="alert" className="text-red-300">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--color-border)] pt-4">
              {defaults.length === defaultProjectSlugs.length && (
                <button
                  type="button"
                  className="mr-auto w-full py-2 text-left text-sm text-[var(--color-primary)] sm:w-auto"
                  onClick={() => setDraft(defaults)}
                >
                  Restore defaults
                </button>
              )}
              <button
                type="button"
                className={adminStyles.buttonSecondary + " max-sm:flex-1 max-sm:px-2"}
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={adminStyles.buttonPrimary + " max-sm:grow max-sm:px-3"}
                disabled={!changed || saving}
                onClick={save}
              >
                {saving ? "Saving…" : "Save selection"}
              </button>
            </div>
          </fieldset>
        )}
      </Modal>
    </section>
  );
}
