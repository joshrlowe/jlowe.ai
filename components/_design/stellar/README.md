# Arrival portfolio preview

Run `npm run dev:preview` and visit [the homepage](http://localhost:3003/design). The preview uses the Pages Router and keeps a single WebGL canvas mounted across the homepage, About, the project archive and project pages.

The first visit to the top of the homepage in a tab opens with a three-second approach to the lens. The star trails shorten during a 0.8-second hyperspace exit, followed by 2.2 seconds of travel through the dust. The name begins to fade in just before the camera settles. Use Skip intro, Escape or scroll to go directly to the content. The circular arrow in the header replays the opening. Direct section links and reduced motion bypass the intro. With reduced motion, the scene stays still until the visitor presses Play. Background tabs stop drawing.

For a [local color comparison](http://localhost:3003/design?palette=aurora), use the swatches or press 1 through 4 to switch between Aurora, Violet, Ember and Silver. Pause the animation to compare the same frame. The comparison controls appear only in development with the `palette` query parameter.

The header links to [About](http://localhost:3003/design/about) and [all projects](http://localhost:3003/design/projects). Explore work jumps to the [homepage carousel](http://localhost:3003/design#projects). Use the arrows, progress marks, left and right keys or a horizontal swipe to change projects. The selection stays in the layout while navigating. On browsers with View Transitions, Explore all projects carries the selected artwork into the matching card. Reduced motion skips the transition.

The archive and carousel use the same non-draft projects from Prisma. The `featuredProjects` function in `work.ts` specifies the homepage selection and display order. The query in `lib/stellarProjects.ts` supplies technologies, dates, links and images.

## Contact

The form uses the existing Resend integration. Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `OWNER_EMAIL` on the server before building to enable direct delivery. The recipient is fixed on the server. The visitor’s email is the reply address. Without these settings the form opens an email draft. The existing rate limiter requires the Upstash settings in Vercel preview and production.

## Imagery

The sky, flight, accretion disk and eclipse are rendered locally. The sky texture stores the distant stars seen through the lens and the noise used for the dust and eclipse. The first pass writes the scene and a visibility mask into an adaptive render target. A second pass draws individual stars at display resolution, capped at 8.4 million pixels. The mask keeps the stars out of the lens shadow, the eclipse and the foreground horizon. During the exit, each star spans its projected positions at shutter open and close. The same stars render as points once the camera slows. Stars at different depths move at different speeds as the pointer moves. On touch screens the sky drifts without requiring a gesture.

The WebP files are stills from the shaders for browsers without WebGL 2. The project gallery uses portfolio screenshots, illustrations and charts drawn from the project descriptions.
