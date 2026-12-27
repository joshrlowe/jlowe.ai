# Browser testing

Follow [local setup](../docs/development.md) first. Keep port 3000 free. The sandbox starts a fresh server with outbound mail disabled and service workers blocked for request interception.

```sh
npm run test:smoke
npm run test:e2e -- --project=chromium arrival.spec.ts accessibility.spec.ts
npm run build:test
PLAYWRIGHT_USE_BUILD=1 npm run test:e2e -- --workers=2
npm run test:visual
```

Use `npm run test:linux -- --project=firefox smoke.spec.ts` after `npm run build:test` if native browser startup fails. Full local verification uses the Linux runner for Firefox. For concurrent worktrees set a distinct `PLAYWRIGHT_PORT` per browser run.

The three desktop engines run functional tests. Mobile Chrome and Mobile Safari run the critical journeys in `smoke.spec.ts`. Those checks allow only GET and HEAD requests and also run after a successful production deployment. Functional contact tests mock the message endpoint.

## Screenshot review

Run `npm run build:test` before comparing screenshots, and rebuild after changing the app. The visual script starts the matching Playwright Linux x86-64 image on a random loopback port and mounts only Playwright packages read-only. Docker Desktop on Apple Silicon needs x86-64 emulation. The app and tests run on the host.

The suite compares eight states at three viewport sizes. It waits for the still artwork, fonts and images. Use `npm run test:e2e:report` to inspect differences. For an intentional change, regenerate just the relevant expectations, for example:

```sh
npm run test:visual -- --grep 'phone.*dialog' --update-snapshots
npm run test:visual
```

Inspect each changed PNG and include it with the change. Also check motion and replay on a hardware-accelerated browser when modifying the WebGL scene.
