import { allowContact } from "@/lib/email/contactLimit";
import { checkRateLimit } from "@/lib/utils/rateLimit";

jest.mock("@/lib/utils/rateLimit", () => ({ checkRateLimit: jest.fn() }));

it("uses a dedicated five-message hourly limit with the contact database fallback", async () => {
  const request = { headers: {} };
  const response = { end: jest.fn() };
  checkRateLimit.mockResolvedValue(false);
  await expect(allowContact(request, response)).resolves.toBe(false);
  expect(checkRateLimit).toHaveBeenCalledWith(request, response, {
    keyPrefix: "portfolio-contact",
    maxRequests: 5,
    windowSeconds: 3600,
    databaseFallback: "Contact",
  });
});
