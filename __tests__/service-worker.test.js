/** @jest-environment node */
import fs from "node:fs";
import vm from "node:vm";

function worker(origin = "https://jlowe.ai") {
  const events = {};
  const put = jest.fn();
  const caches = {
    delete: jest.fn(),
    open: jest.fn(async () => ({ put })),
    match: jest.fn(async () => new Response("offline copy")),
  };
  const fetch = jest.fn(async () => new Response("new portfolio"));
  const clients = { claim: jest.fn() };
  const self = {
    clients,
    location: { origin },
    addEventListener: (name, fn) => {
      events[name] = fn;
    },
  };
  vm.runInNewContext(fs.readFileSync("public/sw.js", "utf8"), { self, URL, caches, fetch });
  async function navigate(path, extra = {}) {
    let response, write;
    events.fetch({
      request: { url: origin + path, mode: "navigate", method: "GET", ...extra },
      respondWith(p) {
        response = p;
      },
      waitUntil(p) {
        write = p;
      },
    });
    await write;
    return response;
  }
  return { events, clients, caches, fetch, put, navigate };
}
test("activation removes just the two previous site caches and takes over existing tabs", async () => {
  const { events, clients, caches } = worker();
  let activated;
  events.activate({
    waitUntil(p) {
      activated = p;
    },
  });
  await activated;
  expect(caches.delete.mock.calls).toEqual([["jlowe-ai-v1"], ["jlowe-ai-v2"]]);
  expect(clients.claim).toHaveBeenCalled();
});
test("a fresh navigation always wins and a failed network request can use an offline copy", async () => {
  const { navigate, fetch, put, caches } = worker();
  const response = await navigate("/");
  expect(await response.text()).toBe("new portfolio");
  expect(caches.match).not.toHaveBeenCalled();
  expect(put).toHaveBeenCalledTimes(1);
  fetch.mockRejectedValueOnce(new Error("offline"));
  expect(await (await navigate("/")).text()).toBe("offline copy");
});
test("never caches previews, admin, API requests, query strings or private responses", async () => {
  const { navigate, fetch, put } = worker();
  for (const path of ["/admin", "/api/projects", "/?draft=true"]) await navigate(path);
  await navigate("/", { method: "POST" });
  await navigate("/", { mode: "cors" });
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(
    new Response("private", { headers: { "cache-control": "private, no-store" } })
  );
  await navigate("/about");
  expect(put).not.toHaveBeenCalled();
  const preview = worker("https://dev.jlowe.ai");
  await preview.navigate("/");
  expect(preview.fetch).not.toHaveBeenCalled();
});
