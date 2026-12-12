import { landingDefaults, withDefaults } from "@/lib/siteCopy";

describe("withDefaults", () => {
  it("keeps the current sentences when nothing is stored", () => {
    expect(withDefaults(landingDefaults, null).aboutHeading).toBe("About me");
    expect(withDefaults(landingDefaults, { content: "old" }).name).toBe("Josh Lowe");
  });

  it("uses a saved sentence and ignores a blank one", () => {
    const merged = withDefaults(landingDefaults, {
      aboutHeading: "Hello",
      name: "   ",
      selectedSlugs: ["cinemr"],
    });
    expect(merged.aboutHeading).toBe("Hello");
    expect(merged.name).toBe("Josh Lowe");
    expect(merged.selectedSlugs).toEqual(["cinemr"]);
  });

  it("keeps the default list when the saved list is empty", () => {
    expect(withDefaults(landingDefaults, { selectedSlugs: [] }).selectedSlugs).toEqual(
      landingDefaults.selectedSlugs
    );
  });
});
