import { revalidatePaths } from "@/lib/revalidatePaths";

it("revalidates each path once and continues past a failed page", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  const revalidate = jest.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValue(true);
  await revalidatePaths({ revalidate }, ["/", "/projects", "/", "/projects/demo"]);
  expect(revalidate.mock.calls).toEqual([["/"], ["/projects"], ["/projects/demo"]]);
  expect(warn).toHaveBeenCalledWith("Failed to revalidate /:", "timeout");
});

it("supports responses without on-demand revalidation", async () => {
  await expect(revalidatePaths({}, ["/"])).resolves.toBeUndefined();
});
