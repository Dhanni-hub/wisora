import { describe, expect, it } from "vitest";
import { getSiteFooterLinks, getSiteNavigation } from "@/lib/site-navigation";

describe("editable site navigation", () => {
  it("keeps the four required destinations and accepts configured labels", () => {
    expect(getSiteNavigation(["Start|/", "Shop|/life", "Code|/tech"])).toEqual([
      { label: "Start", path: "/" },
      { label: "Shop", path: "/life" },
      { label: "Code", path: "/tech" },
      { label: "My Library", path: "/library" },
    ]);
  });

  it("ignores invalid and duplicate destinations", () => {
    expect(getSiteNavigation(["Bad|https://example.com", "Home|/", "Again|/"])).toEqual([
      { label: "Home", path: "/" },
      { label: "Billing", path: "/life" },
      { label: "Wisora Tech", path: "/tech" },
      { label: "My Library", path: "/library" },
    ]);
  });

  it("accepts safe footer links and rejects unsupported schemes", () => {
    expect(
      getSiteFooterLinks([
        "Help|/contact",
        "Site|https://example.com",
        "Unsafe|javascript:alert(1)",
      ]),
    ).toEqual([
      { label: "Help", href: "/contact" },
      { label: "Site", href: "https://example.com" },
    ]);
  });
});
