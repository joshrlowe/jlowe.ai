# Arrival portfolio

Start the app with `npm run dev -- --hostname localhost --port 3003` and open [the homepage](http://localhost:3003/). One WebGL canvas stays mounted across the homepage, About, the archive and project pages.

The first visit to the top of the homepage in a tab opens with a three-second approach. A 0.8-second hyperspace exit leads into 2.2 seconds of travel through dust. The name fades in as the camera settles. The circular arrow replays the flight. Deep links bypass it, reduced motion keeps the scene still, and background tabs stop drawing. On phones the canvas uses the large viewport height to stay stable when the toolbar moves. The mobile renderer holds the viewing angle steady, filters narrow bands and targets 30 fps at rest.

The carousel supports buttons, arrow keys and horizontal swipes. The layout remembers the selection. On browsers with View Transitions, Explore all projects carries the selected artwork into the matching card. Back to top and the homepage logo move through the scenes in reverse. Reduced motion skips both transitions.

The portfolio reads published projects from Prisma. In Projects Admin, use **Edit selection** to add, remove, or reorder published projects. **Restore defaults** selects Pitch Vision, CineMR, and Code Repair Benchmark in that order. **Save selection** updates the carousel in one transaction. An empty selection keeps the archive link. The individual project’s Featured Project checkbox and Homepage order field edit the same settings. Unnumbered projects follow numbered ones in archive order. The archive can filter by technology. Each date label uses the UTC start and release years, showing Present for ongoing work without a release date.

## Project editor

Run the additive migration in `prisma/migrations/20261213010000_project_details` before deploying to another database. It copies the existing carousel selections into project records. Keep the Prisma client current with `npm run prisma:generate`.

At `/admin/projects`, the short description is the card and detail headline. Use the contribution and outcome fields for distinct parts of the story. The optional highlight and its caption should describe a measured result or scope. Choosing Literature review changes the prompts and section labels. Preview uses the same detail component as published pages. Drafts stay out of the archive.

The first gallery image is the cover. Set its focal point and alternative text in the editor. The first PDF is the main reading link. The desktop reader loads hosted PDFs on demand. Phones and external document links use the browser viewer. Paper and reference links require HTTPS. Coauthor emails stay out of public page data.

Configure the server’s `BLOB_READ_WRITE_TOKEN` for a public Vercel Blob store. An authenticated admin requests a scoped client upload token from `/api/admin/project-upload`. Files go directly to storage and are public to anyone with their URLs, even for a draft. Detaching a file removes its link from the project and leaves the stored file intact.

## Contact

The form posts to `/api/contact/message`. Amazon SES in us-east-1 sends plain text from `contact@jlowe.ai` to the configured portfolio inbox with the visitor in Reply-To. Configure `CONTACT_AWS_ROLE_ARN` separately for Vercel preview and production with each OIDC role limited to its environment, sender and recipient. The existing Resend configuration remains available for environments without the contact role.

Local delivery is disabled by default. Set `ENABLE_LOCAL_CONTACT_DELIVERY=true` only when intentionally sending real messages with local credentials. Playwright starts a dedicated server with `DISABLE_CONTACT_DELIVERY=1`, which overrides both local and hosted delivery.

The endpoint limits valid submissions to five per IP per hour. It uses Upstash when configured and otherwise reserves attempts in PostgreSQL using a hashed IP. The request body and email address stay out of the activity log. Tests mock delivery.

## Imagery

The sky, flight, accretion disk and eclipse are rendered locally. The sky texture stores the distant stars seen through the lens and the noise used for the dust and eclipse. The first pass writes the scene and a visibility mask into an adaptive render target. A second pass draws individual stars at display resolution, capped at 8.4 million pixels. The mask keeps the stars out of the lens shadow, the eclipse and the foreground horizon. During the exit, each star spans its projected positions at shutter open and close. The same stars render as points once the camera slows. Stars at different depths move at different speeds as the pointer moves. On touch screens the sky drifts without requiring a gesture.

The WebP files are stills from the shaders for browsers without WebGL 2 and for software rasterizers such as SwiftShader. See the [project covers and prompts](../../../docs/project-covers.md) for the gallery assets.
