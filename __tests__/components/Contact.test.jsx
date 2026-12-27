import ContactRedirect, { getServerSideProps } from "@/pages/contact";
import { render } from "@testing-library/react";

describe("Contact page", () => {
  it("sends visitors to the portfolio contact section", async () => {
    const result = await getServerSideProps();
    expect(render(<ContactRedirect />).container).toBeEmptyDOMElement();
    expect(result).toEqual({
      redirect: { destination: "/#contact", permanent: false },
    });
  });
});
