import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("landing page", () => {
  it("leads with settlement value and useful calls to action", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("Stablecoin payments");
    expect(html).toContain('href="/overview"');
    expect(html).toContain("Live on public testnets");
    expect(html).toContain("0x5c042c3d0b69ab95d7427175117c75218c6efd6b");
    expect(html.indexOf("Stablecoin payments")).toBeLessThan(html.indexOf("Attestcoin"));
  });
});
