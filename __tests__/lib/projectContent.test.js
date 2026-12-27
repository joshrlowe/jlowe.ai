import { validateProjectContent, webUrl } from "@/lib/projectContent";

it.each(["https://", "http://example.test", "https://user@example.test", "//example.test"])(
  "rejects malformed, insecure or credential-bearing URLs (%s)",
  (value) => {
    expect(webUrl(value)).toBeNull();
    expect(validateProjectContent({ links: { live: value } })).toMatch(/HTTPS/);
  }
);

it.each([
  [{ teamMembers: [{ name: "  " }] }, /collaborator/],
  [{ teamMembers: [{ name: "Editor", email: 123 }] }, /collaborator/],
  [{ images: ["invalid"] }, /images/],
  [{ images: Array(11).fill("https://example.test/image.png") }, /ten images/],
  [{ featuredOrder: 0 }, /positive/],
  [{ featuredOrder: 1.25 }, /whole number/],
  [{ featuredOrder: 2147483648 }, /carousel/],
])("validates optional publishing fields %#", (content, error) => {
  expect(validateProjectContent(content)).toMatch(error);
});

it("accepts the maximum gallery length and database order", () => {
  expect(
    validateProjectContent({
      images: Array(10).fill("https://example.test/photo.png"),
      teamMembers: [{ name: "Editor" }],
      featuredOrder: 2147483647,
    })
  ).toBeNull();
});
