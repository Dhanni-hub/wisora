export type MainNavigationPath = "/" | "/life" | "/tech" | "/library";

export type MainNavigationItem = {
  label: string;
  path: MainNavigationPath;
};

export const DEFAULT_SITE_NAVIGATION: MainNavigationItem[] = [
  { label: "Home", path: "/" },
  { label: "Billing", path: "/life" },
  { label: "Wisora Tech", path: "/tech" },
  { label: "My Library", path: "/library" },
];

export const DEFAULT_FOOTER_LINKS = [
  "Billing|/life",
  "Wisora Tech|/tech",
  "My Library|/library",
  "About us|/about",
  "Contact & support|/contact",
  "FAQs|/faq",
  "Privacy policy|/privacy",
  "Terms & conditions|/terms",
  "Refund policy|/refunds",
];

const navigationPaths = new Set<MainNavigationPath>(["/", "/life", "/tech", "/library"]);

export function getSiteNavigation(value: unknown): MainNavigationItem[] {
  if (!Array.isArray(value)) return DEFAULT_SITE_NAVIGATION;
  const configured: MainNavigationItem[] = [];
  const seen = new Set<MainNavigationPath>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const [label, path] = entry.split("|").map((part) => part.trim());
    if (!label || !path || !navigationPaths.has(path as MainNavigationPath)) continue;
    const typedPath = path as MainNavigationPath;
    if (seen.has(typedPath)) continue;
    seen.add(typedPath);
    configured.push({ label, path: typedPath });
  }
  for (const item of DEFAULT_SITE_NAVIGATION) {
    if (!seen.has(item.path)) configured.push(item);
  }
  return configured;
}

export function getSiteFooterLinks(value: unknown) {
  const entries = Array.isArray(value) ? value : DEFAULT_FOOTER_LINKS;
  return entries.flatMap((entry) => {
    if (typeof entry !== "string") return [];
    const separator = entry.indexOf("|");
    if (separator < 1) return [];
    const label = entry.slice(0, separator).trim();
    const href = entry.slice(separator + 1).trim();
    if (
      !label ||
      !href ||
      (!href.startsWith("/") && !/^https?:\/\//i.test(href) && !href.startsWith("mailto:"))
    )
      return [];
    return [{ label, href }];
  });
}
