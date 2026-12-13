import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { FormField, TagInput, adminStyles, PROJECT_STATUSES } from "../shared";
import { ProjectResources } from "./ProjectResources";
import { DraftPreview } from "./DraftPreview";
import type { Resource, ImageInput } from "@/lib/projectContent";
import { projectCategories } from "@/lib/siteCopy";
import TeamMemberManager from "../TeamMemberManager";
import ImageUploader from "../ImageUploader";

export interface ProjectFormData {
  contribution: string;
  outcome: string;
  metric: string;
  metricLabel: string;
  featuredOrder: number | null;
  title: string;
  slug: string;
  shortDescription: string;
  longDescription: string;
  tags: string[];
  techStack: string[];
  links: { github: string; live: string; references: Resource[] };
  images: ImageInput[];
  backgroundImage: string;
  papers: Resource[];
  category: string;
  featured: boolean;
  status: string;
  startDate: string;
  releaseDate: string;
  teamMembers: { name: string; email?: string | null }[];
}

interface ProjectFormProps {
  formData: ProjectFormData;
  setFormData: Dispatch<SetStateAction<ProjectFormData>>;
  saving: boolean;
  onSave: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  isEditing?: boolean;
}

export default function ProjectForm({
  formData,
  setFormData,
  saving,
  onSave,
  onCancel,
  isEditing = false,
}: ProjectFormProps) {
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const review = formData.category === "Literature review";
  const handleAddTag = (tag: string) => {
    if (!formData.tags.includes(tag)) {
      setFormData({ ...formData, tags: [...formData.tags, tag] });
    }
  };

  const handleRemoveTag = (index: number) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((_, i) => i !== index),
    });
  };

  const handleAddTech = (tech: string) => {
    if (!formData.techStack.includes(tech)) {
      setFormData({ ...formData, techStack: [...formData.techStack, tech] });
    }
  };

  const handleRemoveTech = (index: number) => {
    setFormData({
      ...formData,
      techStack: formData.techStack.filter((_, i) => i !== index),
    });
  };

  return (
    <form onSubmit={onSave} className="space-y-4">
      <button
        type="button"
        className={adminStyles.buttonSecondary}
        disabled={busy}
        onClick={() => setPreview(!preview)}
      >
        {preview ? "Continue editing" : "Preview project"}
      </button>
      {preview && <DraftPreview form={formData} />}
      <fieldset className="min-w-0 space-y-4" hidden={preview} disabled={busy || saving}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            label="Title"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: (e.target as HTMLInputElement).value })
            }
            required
          />
          <FormField
            label="Slug"
            value={formData.slug}
            onChange={(e) =>
              setFormData({
                ...formData,
                slug: (e.target as HTMLInputElement).value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
              })
            }
            required
          />
        </div>

        <FormField
          label="Category"
          value={formData.category || ""}
          onChange={(e) =>
            setFormData({ ...formData, category: (e.target as HTMLSelectElement).value })
          }
          options={[
            { value: "", label: "Unspecified" },
            ...projectCategories.map((category) => ({ value: category, label: category })),
          ]}
        />

        <FormField
          label="Status"
          value={formData.status}
          onChange={(e) => {
            const newStatus = (e.target as HTMLSelectElement).value;
            if (newStatus === "InProgress") {
              setFormData({ ...formData, status: newStatus, releaseDate: "" });
            } else {
              setFormData({ ...formData, status: newStatus });
            }
          }}
          options={[...PROJECT_STATUSES]}
        />

        <div
          className={`grid gap-4 ${formData.status === "InProgress" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}
        >
          <FormField
            label="Start Date"
            type="date"
            value={formData.startDate}
            onChange={(e) =>
              setFormData({ ...formData, startDate: (e.target as HTMLInputElement).value })
            }
          />
          {formData.status !== "InProgress" && (
            <FormField
              label="Release Date"
              type="date"
              value={formData.releaseDate}
              onChange={(e) =>
                setFormData({ ...formData, releaseDate: (e.target as HTMLInputElement).value })
              }
            />
          )}
        </div>

        <FormField
          label="Short Description"
          placeholder="One sentence for the thumbnail and project headline"
          value={formData.shortDescription}
          onChange={(e) =>
            setFormData({ ...formData, shortDescription: (e.target as HTMLTextAreaElement).value })
          }
          rows={2}
        />

        <FormField
          label={review ? "What I reviewed" : "My contribution"}
          rows={3}
          value={formData.contribution}
          onChange={(e) => setFormData({ ...formData, contribution: e.target.value })}
        />
        <FormField
          label={review ? "Key finding" : "Outcome"}
          rows={3}
          value={formData.outcome}
          onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
        />
        <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
          <FormField
            label="Highlight (optional)"
            value={formData.metric}
            placeholder={review ? "14" : "39.24%"}
            onChange={(e) => setFormData({ ...formData, metric: e.target.value })}
          />
          <FormField
            label="What the number means"
            value={formData.metricLabel}
            placeholder={review ? "Studies reviewed" : "Mean diagnostic accuracy on the benchmark"}
            onChange={(e) => setFormData({ ...formData, metricLabel: e.target.value })}
          />
        </div>
        <FormField
          label="Description"
          placeholder="Background, approach and limitations. Use blank lines between paragraphs."
          value={formData.longDescription}
          onChange={(e) =>
            setFormData({ ...formData, longDescription: (e.target as HTMLTextAreaElement).value })
          }
          rows={4}
        />

        <TagInput
          label="Tags"
          tags={formData.tags}
          onAdd={handleAddTag}
          onRemove={handleRemoveTag}
          placeholder="Add tag"
        />

        <TagInput
          label="Tech Stack"
          tags={formData.techStack}
          onAdd={handleAddTech}
          onRemove={handleRemoveTech}
          placeholder="Add technology"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            label="GitHub URL"
            type="url"
            value={formData.links.github}
            onChange={(e) =>
              setFormData({
                ...formData,
                links: { ...formData.links, github: (e.target as HTMLInputElement).value },
              })
            }
          />
          <FormField
            label="Live URL"
            type="url"
            value={formData.links.live}
            onChange={(e) =>
              setFormData({
                ...formData,
                links: { ...formData.links, live: (e.target as HTMLInputElement).value },
              })
            }
          />
        </div>

        <p className="text-sm text-[var(--color-text-muted)]">
          The first image appears on the homepage, archive and detail page. Additional images form a
          gallery. Uploads are public immediately.
        </p>
        <ImageUploader
          label="Project Images (Thumbnail)"
          images={formData.images}
          onChange={(images) => setFormData({ ...formData, images })}
          onBusy={setBusy}
          maxImages={10}
        />
        <FormField
          label="Fallback image"
          value={formData.backgroundImage}
          placeholder="Local image path or HTTPS URL"
          onChange={(e) => setFormData({ ...formData, backgroundImage: e.target.value })}
        />
        <ProjectResources
          papers={formData.papers || []}
          references={formData.links.references || []}
          onBusy={setBusy}
          onChange={(field, entries) =>
            setFormData((current) =>
              field === "papers"
                ? { ...current, papers: entries }
                : { ...current, links: { ...current.links, references: entries } }
            )
          }
        />
        <p className="text-sm text-[var(--color-text-muted)]">
          {review ? "Coauthors" : "Collaborators"} appear by name. Emails stay private.
        </p>

        <TeamMemberManager
          teamMembers={formData.teamMembers || []}
          onChange={(teamMembers) => setFormData({ ...formData, teamMembers })}
        />

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="featured"
            checked={formData.featured}
            onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
            className="rounded"
          />
          <label htmlFor="featured" className="text-sm text-[var(--color-text-primary)]">
            Featured Project
          </label>
        </div>

        {formData.featured && (
          <FormField
            label="Homepage order"
            type="number"
            value={formData.featuredOrder ?? ""}
            placeholder="Leave blank to appear after numbered projects"
            onChange={(e) =>
              setFormData({
                ...formData,
                featuredOrder: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        )}
      </fieldset>
      <div className="flex justify-end gap-4 pt-4 border-t border-[var(--color-border)]">
        <button type="button" onClick={onCancel} className={adminStyles.buttonSecondary}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || busy || preview}
          className={adminStyles.buttonPrimary}
        >
          {saving ? "Saving..." : isEditing ? "Update" : "Create"}
        </button>
      </div>
    </form>
  );
}
