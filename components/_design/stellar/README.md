# Arrival portfolio preview

Run `npm run dev:preview` and visit [the homepage](http://localhost:3003/design). The preview uses the Pages Router and keeps a single WebGL canvas mounted across the homepage, About, the project archive and project pages.

The first visit to the top of the homepage in a tab opens with a three-second flight. Use Skip intro, Escape or scroll to go directly to the content. The circular arrow in the header replays the opening. Direct section links and reduced motion bypass the intro. With reduced motion, the scene stays still until the visitor presses Play. Background tabs stop drawing.

The project archive reads non-draft projects from Prisma. The homepage features three handpicked slugs. The entries in `work.ts` supply short project narratives. The query in `lib/stellarProjects.ts` supplies technologies, dates, links and images.

## Contact

The form uses the existing Resend integration. Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `OWNER_EMAIL` on the server before building to enable direct delivery. The recipient is fixed on the server. The visitor’s email is the reply address. Without these settings the form opens an email draft. The existing rate limiter requires the Upstash settings in Vercel preview and production.

## Imagery

The day texture uses NASA Earth Observatory’s [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/), August 2004, with topography and bathymetry. The lights use the [2016 Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Both are 2048 × 1024 JPEG maps from NASA’s image service. The star trails, gravitational lens, planet shading, clouds, atmosphere and eclipse are rendered locally. The animation compresses time and distance for visual effect.

The WebP files are stills from the shaders for browsers without WebGL 2. The project gallery uses portfolio screenshots, illustrations and charts drawn from the project descriptions.
