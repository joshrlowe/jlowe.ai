import { useState, useRef } from "react";
import { notify } from "@/components/admin/notice";

import { uploadProjectFile } from "@/lib/projectUpload";
import { imageUrl, type ImageInput } from "@/lib/projectContent";

interface ImageUploaderProps {
  images?: ImageInput[];
  onChange: (images: ImageInput[]) => void;
  onBusy?: (value: boolean) => void;
  maxImages?: number;
  label?: string;
}

export default function ImageUploader({
  images = [],
  onChange,
  onBusy,
  maxImages = 10,
  label = "Project Images",
}: ImageUploaderProps) {
  const [newUrl, setNewUrl] = useState("");
  const [inputMode, setInputMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addImageFromUrl = () => {
    if (!imageUrl(newUrl.trim())) {
      notify("Use an HTTPS link or a local image path.", "error");
      return;
    }
    if (newUrl.trim() && images.length < maxImages) {
      onChange([...images, newUrl.trim()]);
      setNewUrl("");
    }
  };

  const addFile = async (file?: File) => {
    if (!file || uploading) return;

    if (images.length >= maxImages) {
      notify(`Maximum ${maxImages} images allowed`, "error");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      notify("File size must be less than 10MB", "error");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      notify("Only JPEG, PNG, GIF, and WebP images are allowed", "error");
      return;
    }

    setUploading(true);
    onBusy?.(true);
    try {
      const url = await uploadProjectFile(file);
      onChange([...images, url]);
      notify("Image uploaded successfully!");
    } catch {
      notify("Failed to upload image", "error");
    } finally {
      setUploading(false);
      onBusy?.(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  function move(index: number, target: number) {
    const next = [...images];
    next.splice(target, 0, ...next.splice(index, 1));
    onChange(next);
  }

  function edit(index: number, update: { alt?: string; position?: string }) {
    onChange(
      images.map((image, i) =>
        i !== index ? image : { ...(typeof image === "string" ? { url: image } : image), ...update }
      )
    );
  }

  const removeImage = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const isMaxReached = images.length >= maxImages;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <label className="block text-sm font-medium text-[var(--color-text-primary)]">
          {label} ({images.length}/{maxImages})
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setInputMode("upload")}
            className={`px-3 py-1 text-xs rounded-lg transition-colors ${
              inputMode === "upload"
                ? "bg-[var(--color-primary)] text-[#03060c]"
                : "bg-[var(--color-bg-darker)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setInputMode("url")}
            className={`px-3 py-1 text-xs rounded-lg transition-colors ${
              inputMode === "url"
                ? "bg-[var(--color-primary)] text-[#03060c]"
                : "bg-[var(--color-bg-darker)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            URL
          </button>
        </div>
      </div>

      {inputMode === "upload" ? (
        <div
          role="button"
          aria-label="Choose image"
          tabIndex={uploading || isMaxReached ? -1 : 0}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          key="picker"
          onClick={() => !uploading && !isMaxReached && fileInputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (fileInputRef.current?.matches(":disabled")) return;
            if (event.dataTransfer.files.length > 1)
              return notify("Drop one image at a time.", "error");
            void addFile(event.dataTransfer.files[0]);
          }}
          className={`relative border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
            isMaxReached
              ? "border-[var(--color-border)] opacity-50 cursor-not-allowed"
              : uploading
                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 cursor-wait"
                : "border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-bg-darker)] cursor-pointer"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => void addFile(event.currentTarget.files?.[0])}
            className="hidden"
            disabled={isMaxReached || uploading}
          />
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-[var(--color-text-muted)]">Uploading...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <svg
                className="w-10 h-10 text-[var(--color-text-muted)]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              <div>
                <span className="text-[var(--color-primary)] font-medium">Click to upload</span>
                <span className="text-[var(--color-text-muted)]"> or drag and drop</span>
              </div>
              <span className="text-xs text-[var(--color-text-muted)]">
                {isMaxReached ? "Maximum images reached" : "PNG, JPG, GIF, WebP up to 10MB"}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            key="url-input"
            type="text"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addImageFromUrl();
              }
            }}
            placeholder="Enter image URL..."
            className="min-w-0 flex-1 px-4 py-2 rounded-lg bg-[var(--color-bg-darker)] border border-[var(--color-border)] text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            disabled={isMaxReached}
          />
          <button
            type="button"
            onClick={addImageFromUrl}
            disabled={isMaxReached || !newUrl.trim()}
            className="px-4 py-2 rounded-lg border border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[#03060c] disabled:opacity-50 transition-colors"
          >
            Add
          </button>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {images.map((img, index) => {
            const imgUrl = typeof img === "string" ? img : img.url || img.src || "";
            const data = typeof img === "string" ? {} : img;
            return (
              <div key={index} className="relative group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(imgUrl) || undefined}
                  style={{ objectPosition: data.position || "center", aspectRatio: "2" }}
                  alt={`Project image ${index + 1}`}
                  className="w-full object-cover rounded-lg border border-[var(--color-border)]"
                />
                <button
                  type="button"
                  aria-label={"Remove image " + (index + 1)}
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 text-white text-xs  transition-opacity flex items-center justify-center"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
                <div className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  {index === 0 ? (
                    <strong>Cover</strong>
                  ) : (
                    <button type="button" className="underline" onClick={() => move(index, 0)}>
                      Make cover
                    </button>
                  )}
                  {index > 0 && (
                    <button type="button" onClick={() => move(index, index - 1)}>
                      Earlier
                    </button>
                  )}
                  {index + 1 < images.length && (
                    <button type="button" onClick={() => move(index, index + 1)}>
                      Later
                    </button>
                  )}
                  <select
                    aria-label={"Crop focus for image " + (index + 1)}
                    className="ml-auto rounded bg-[var(--color-bg-card)] p-1"
                    value={data.position || "center"}
                    onChange={(e) => edit(index, { position: e.target.value })}
                  >
                    {["center", "top", "bottom", "left", "right"].map((side) => (
                      <option key={side} value={side}>
                        Focus {side}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  aria-label={"Alt text for image " + (index + 1)}
                  placeholder="Describe this image"
                  value={data.alt || ""}
                  onChange={(e) => edit(index, { alt: e.target.value })}
                  className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg-darker)] p-2 text-sm"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
