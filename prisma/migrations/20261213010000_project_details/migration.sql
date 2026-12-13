ALTER TABLE "projects"
  ADD COLUMN IF NOT EXISTS "contribution" TEXT,
  ADD COLUMN IF NOT EXISTS "outcome" TEXT,
  ADD COLUMN IF NOT EXISTS "metric" TEXT,
  ADD COLUMN IF NOT EXISTS "metricLabel" TEXT,
  ADD COLUMN IF NOT EXISTS "featuredOrder" INTEGER;

-- Preserve the published homepage order when moving selection to the projects.
WITH picks AS (
  SELECT slug, position::int AS rank
  FROM "page_content",
       jsonb_array_elements_text("content"->'selectedSlugs') WITH ORDINALITY AS slot(slug, position)
  WHERE "pageKey" = 'landing' AND slug <> ''
)
UPDATE "projects" p
SET "featured" = (p.slug IN (SELECT slug FROM picks)),
    "featuredOrder" = (SELECT min(rank) FROM picks WHERE picks.slug = p.slug)
WHERE p.slug IS NOT NULL AND EXISTS (SELECT 1 FROM picks);
