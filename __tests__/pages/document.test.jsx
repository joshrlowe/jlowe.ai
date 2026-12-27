/** @jest-environment node */
import { renderToStaticMarkup } from "react-dom/server";
import Document from "@/pages/_document";
import {
  spaceGrotesk,
  plusJakartaSans,
  jetbrainsMono,
  oswald,
  roboto,
  sourceCodePro,
} from "@/lib/fonts";

jest.mock("next/document", () => ({
  Html: "html",
  Head: "head",
  Main: () => <main id="__next" />,
  NextScript: () => <script src="/runtime.js" />,
}));

it("declares the page language, desktop and touch icons, and hydration target", () => {
  const html = renderToStaticMarkup(<Document />);
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('rel="icon" href="/favicon.ico"');
  expect(html).toContain('rel="apple-touch-icon"');
  expect(html).toContain('id="__next"');
  expect(html.indexOf('src="/runtime.js"')).toBeGreaterThan(html.indexOf('id="__next"'));
});

it("keeps legacy typography names mapped to the heading, body and monospace fonts", () => {
  expect(spaceGrotesk.className).toBeTruthy();
  expect(oswald).toBe(spaceGrotesk);
  expect(roboto).toBe(plusJakartaSans);
  expect(sourceCodePro).toBe(jetbrainsMono);
});
