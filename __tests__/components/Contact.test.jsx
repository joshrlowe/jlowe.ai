import { getServerSideProps } from "@/pages/contact";

describe("Contact page", () => {
  it("sends visitors to the portfolio contact section", async () => {
    const result = await getServerSideProps();
    expect(result).toEqual({
      redirect: { destination: "/#contact", permanent: false },
    });
  });
});
