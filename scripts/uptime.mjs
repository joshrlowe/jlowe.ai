import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export async function probe(origin) {
  const dev = origin === "https://dev.jlowe.ai";
  for (const path of ["/api/health", "/", "/admin/login", "/admin/dashboard"]) {
    let response;
    try {
      response = await fetch(origin + path, {
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      const redirect = path === "/admin/dashboard" || (dev && path === "/");
      if (redirect) {
        const next = new URL(response.headers.get("location") || "/", origin);
        if (
          ![302, 303, 307, 308].includes(response.status) ||
          next.origin !== origin ||
          next.pathname !== "/admin/login"
        )
          throw Error();
      } else {
        if (response.status !== 200) throw Error();
        if (path === "/api/health") {
          if ((await response.json()).ok !== true) throw Error();
        } else if (!(await response.text()).includes('id="__next"')) throw Error();
      }
    } catch {
      throw new Error(
        origin +
          path +
          " failed (" +
          (response?.status ?? "network or timeout") +
          "). " +
          (path === "/api/health"
            ? "Check database reachability and migrations."
            : "Check routing, login protection and deployment health.")
      );
    } finally {
      if (response && !response.bodyUsed) await response.body?.cancel();
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = { main: "https://jlowe.ai", dev: "https://dev.jlowe.ai" }[process.argv[2]];
  if (!origin) throw new Error("Choose main or dev");
  for (let i = 1; i <= 3; i++) {
    try {
      await probe(origin);
      console.log("Passed application, database and login checks for " + origin);
      break;
    } catch (error) {
      if (i === 3) {
        console.error("::error::" + error.message);
        process.exitCode = 1;
        break;
      }
      await pause(10000);
    }
  }
}
