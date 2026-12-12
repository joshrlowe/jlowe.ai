import { devAccessDecision } from "@/lib/auth/devAccess";

const allowed = "joshlowe.cs@gmail.com";

describe("dev site access", () => {
  it("lets anyone open the production homepage", () => {
    expect(
      devAccessDecision({
        host: "jlowe.ai",
        pathname: "/",
        allowedEmail: allowed,
      })
    ).toBe("allow");
  });

  it("still requires a session for production admin", () => {
    expect(
      devAccessDecision({
        host: "jlowe.ai",
        pathname: "/admin/dashboard",
        allowedEmail: allowed,
      })
    ).toBe("login");
    expect(
      devAccessDecision({
        host: "jlowe.ai",
        pathname: "/admin/dashboard",
        email: "someone-else@example.com",
        role: "admin",
        allowedEmail: allowed,
      })
    ).toBe("allow");
  });

  it("rejects an anonymous visit to the dev site", () => {
    expect(
      devAccessDecision({
        host: "dev.jlowe.ai",
        pathname: "/",
        allowedEmail: allowed,
      })
    ).toBe("login");
  });

  it("rejects a different email on the dev site", () => {
    expect(
      devAccessDecision({
        host: "dev.jlowe.ai",
        pathname: "/projects",
        email: "someone-else@example.com",
        role: "admin",
        allowedEmail: allowed,
      })
    ).toBe("login");
  });

  it("allows the listed admin through the dev site", () => {
    expect(
      devAccessDecision({
        host: "dev.jlowe.ai",
        pathname: "/",
        email: "JoshLowe.CS@gmail.com",
        role: "admin",
        allowedEmail: allowed,
      })
    ).toBe("allow");
  });

  it("keeps login, auth, cron, and inngest open on the dev host", () => {
    for (const pathname of ["/admin/login", "/api/auth/session", "/api/cron/qualified-leads-digest", "/api/inngest"]) {
      expect(
        devAccessDecision({
          host: "dev.jlowe.ai",
          pathname,
          allowedEmail: allowed,
        })
      ).toBe("allow");
    }
  });
});
