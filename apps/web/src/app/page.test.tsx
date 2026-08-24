import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("landing page", () => {
  it("leads with settlement value and useful calls to action", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("The <em>verifiable settlement layer</em> for business receivables");
    expect(html).toContain('href="/overview"');
    expect(html).toContain("Powered by Creditcoin USC");
    expect(html).toContain("0x5c042c3d0b69ab95d7427175117c75218c6efd6b");
    // Hero leads with the RWA product value before explaining the sponsor technology.
    expect(html.indexOf("settlement layer</em>")).toBeLessThan(html.indexOf("Prove through Attestcoin"));
  });
});
