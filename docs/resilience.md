# Portfolio recovery and monitoring

## Release boundaries

The dev preview requires two-step verification before an admin can read or edit dashboard content. A password-only session can reach enrollment and sign out. The account owner must scan the authenticator and save the eight codes privately. To opt in on production use Quick actions in the existing dashboard. Before setting `ADMIN_MFA_REQUIRED=true` on any additional environment, verify a second-factor login and a recovery path for every administrator. Never share the encryption key across databases or restore the database without recovering its corresponding key separately.

The independent monitor, bucket and writer role are defined in Velocity under `infra/terraform/modules/portfolio`. They are off by default and cover dev only. No code here changes AWS settings. Backups require a separate reviewed activation. A successful manual health run verifies the routes. It cannot demonstrate that future notifications will arrive.

## Operational checks

- Run `node scripts/uptime.mjs dev` for login, signed-out redirects, home and database readiness. The [GitHub workflow](../.github/workflows/uptime.yml) has a 15-minute schedule and can be delayed. The independent monitor checks every five minutes. Two consecutive bad or missing metrics trigger the dev SNS topic, and a return to OK also publishes. The backup metric requires a completed snapshot within 24 hours.
- Confirm the subscription, then obtain approval for a test notification to an agreed test destination. Record an alarm transition, receipt and recovery with timestamps. Do not deliberately take down the site. If every metric disappears, check EventBridge delivery, Lambda errors and CloudWatch permissions first.
- The dev stack can reuse the existing AWS monthly budget with actual and forecast alerts. It covers the account. Confirm existing budgets and the owner-approved limit before activation. The [Vercel Hobby plan](https://vercel.com/docs/plans) uses included usage alerts. Check [notification preferences](https://vercel.com/docs/notifications) for team usage thresholds and verify delivery separately. No automatic plan upgrade or spending action is configured.
- Run `npm run audit:schema` with a scoped `AUDIT_DATABASE_URL` injected into the process. It checks migration checksums, the model diff, search objects and the MFA foreign key. A mismatch or failed inspection returns nonzero. Do not pipe a database URL through shell history.

## Production schema review

The January 2 read-only comparison found five recorded migrations out of nine. The missing comment moderation fields affect both public and admin comment queries. The preview database has the complete baseline. Production needs separate review before any change.

1. Confirm the production cluster, a usable restore point, protected backup and a maintenance window. Re-run the audit. Inspect changes privately with Prisma's schema datasource diff and compare any newer migration files. Stop on unexpected drift or any partial moderation migration.
2. If the legacy comments table is still missing all four fields, review [the existing migration](../prisma/migrations/20260508120000_comment_moderation/migration.sql). It changes the default for approved, adds moderation metadata, maps old visibility to approved or held, and builds an index. Check row counts, lock time and the old visibility split. After approval, execute only this migration in a transaction with a short lock timeout. Verify the visibility split and index before committing. The local recovery drill tests both visibility cases.
3. Compare the effects of the catch-up, project category and project details migrations against live columns, foreign keys, indexes and the intended published ordering. Historical data changes require content verification. Never replay the homepage ordering update as a shortcut.
4. Mark only proven migrations individually with `prisma migrate resolve --applied`. Re-run the audit and check comment listing, moderation and project ordering. Do not use an unreviewed bulk deploy or reset.

## Preview backups

Target at most 24 hours of lost work and a two-hour recovery. Measure both in a hosted exercise before claiming those targets. Snapshots contain personal data. Use a private isolated recovery host and disable outbound jobs and mail.

1. After infrastructure review, protect a GitHub environment named `preview-backups` so only protected main can enter. The [backup workflow](../.github/workflows/preview-backup.yml) is dormant until reviewed on main and explicitly enabled. Never use repository-wide production credentials. OIDC limits the writer to conditional creates in the dev archive prefix.
2. Supply environment secrets `PREVIEW_DATABASE_URL` and `PREVIEW_BLOB_TOKEN` for the isolated preview resources. Use a dedicated read-only database role with access to the public schema and the system identifier. Set environment variables `PREVIEW_DATABASE_FINGERPRINT` to the SHA-256 hex digest of the decimal PostgreSQL system identifier without whitespace, `PREVIEW_BLOB_HOST` to the approved public store hostname, and `PREVIEW_BACKUP_ROLE` and `PREVIEW_BACKUP_BUCKET` from the dev Terraform outputs. Verify both bindings against provider metadata independently.
3. Supply an independently verified armored OpenPGP **public** encryption certificate as `PREVIEW_ARCHIVE_PUBLIC_KEY`. Keep the private key offline, separately from the MFA key and AWS. Test decryption before enabling. Keep retired keys for the lifetime of their snapshots.
4. Set the repository variable `PREVIEW_BACKUPS_ENABLED=true` only after those checks. Dispatch a test and verify the database, file count, completion marker and freshness alarm. Schedules run twice daily from the default branch. The first encrypted object contains a custom-format public schema dump. Each Blob has its own numbered ciphertext. An encrypted manifest is written last and binds the original paths, types, sizes, versions and SHA-256 digests. Treat incomplete runs as failed. Database and Blob snapshots are separate reads, so pause publishing for a consistent recovery point.
5. The tools require Node 24, PostgreSQL 17 clients and GnuPG. They fail on oversized archives or individual files (256 MiB per command output). Move to a streaming implementation before approaching that bound. Budget for storage, requests, network transfer, monitoring and build minutes. Versioned S3 expiration starts at day 30, then noncurrent versions expire after another day. Lifecycle deletion is asynchronous.

## Quarterly restore drill

Run `npm run build:test`, `npm run test:ops`, `npm run test:mfa` and `npm run test:recovery` locally. The drill encrypts a disposable database and sample file, verifies the recovered schema and data and checks MFA on both sides of a simulated rollback. It never switches hosted traffic.

For an approved hosted rehearsal, retrieve a single complete prefix with an independent read-only role. Verify the source and object versions. Decrypt only on the isolated host with the correct keyring. Never run SQL from an untrusted archive. The following commands expect a fresh destination, a private work directory, and a newly created, empty recovery database with pgvector installed and a pre-existing public schema. Set the recovery connection through libpq environment variables and independently confirm its identity before restoring.

```sh
set -eu
umask 077
node scripts/ops/backup.mjs restore ./ciphertext ./recovered
pg_restore --list ./recovered/database > ./all-entries
node scripts/ops/rehearse.mjs restore-list < ./all-entries > ./entries
pg_restore --single-transaction --exit-on-error --no-owner --no-acl \
  --use-list=./entries --dbname="$PGDATABASE" ./recovered/database
```

The list filter skips only duplicate creation of the public schema. Check indexes, triggers, the migration ledger and record counts. The manifest maps zero-based `blob-N` files to object names. Restore a sample at a new isolated key, compare its downloaded digest and check the corresponding content reference. Never write a manifest path directly to disk. For preview roles that cannot create databases, `rehearseProjects` in [the rehearsal helper](../scripts/ops/rehearse.mjs) compares the project data in a temporary table and rolls back. This covers a subset of the full hosted restore. Remove temporary objects, decrypted data and the recovery database after verifying their identities. Record elapsed time, recovery point, failures and cleanup without secrets.
