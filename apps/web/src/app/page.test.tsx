import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("landing page", () => {
  it("leads with settlement value and useful calls to action", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("Know when money has");
    expect(html).toContain('href="/overview"');
    expect(html).toContain("$49/month");
    expect(html).toContain("Pricing is an Alpha hypothesis");
    expect(html.indexOf("Know when money has")).toBeLessThan(html.indexOf("Attestcoin"));
  });
});
