import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("landing page", () => {
  it("leads with settlement value and useful calls to action", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("The <em>proof layer</em>");
    expect(html).toContain('href="/overview"');
    expect(html).toContain("Powered by Creditcoin USC");
    expect(html).toContain("0x5c042c3d0b69ab95d7427175117c75218c6efd6b");
    // Hero leads with the value (proof layer) before the sponsor technology (Attestcoin).
    expect(html.indexOf("proof layer</em>")).toBeLessThan(html.indexOf("Prove through Attestcoin"));
  });
});
