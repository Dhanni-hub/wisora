import { Link, useLocation } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Code2,
  Home,
  Library,
  ShoppingBag,
  Search,
  User,
  ArrowUpRight,
  Coins,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { contentOf, storeQuery } from "@/lib/store-query";
import { WISORA_ADMIN_EMAIL } from "@/lib/admin";
import {
  getSiteFooterLinks,
  getSiteNavigation,
  type MainNavigationPath,
} from "@/lib/site-navigation";
import { useStoreContext } from "./store-context";
import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

function navIcon(path: MainNavigationPath) {
  if (path === "/") return Home;
  if (path === "/life") return Coins;
  if (path === "/tech") return Code2;
  return Library;
}

function safeImageUrl(value: unknown) {
  return typeof value === "string" && (value.startsWith("/") || /^https:\/\//i.test(value))
    ? value
    : null;
}

export function Brand() {
  const { data } = useSuspenseQuery(storeQuery);
  const site = contentOf(data, "site");
  const logo = safeImageUrl(site["logo_url"]);
  return (
    <Link to="/" className="brand">
      {logo ? (
        <img className="brand-logo" src={logo} alt="" />
      ) : (
        <span className="brand-mark">
          <BookOpen size={28} strokeWidth={2} />
        </span>
      )}
      {site["name"] || "Wisora"}
      <span className="text-primary">.</span>
    </Link>
  );
}

export function StoreShell({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(storeQuery);
  const queryClient = useQueryClient();
  const site = contentOf(data, "site");
  const { cart, user } = useStoreContext();
  const { pathname } = useLocation();
  const navigation = getSiteNavigation(site["navigation"]);
  const footerLinks = getSiteFooterLinks(site["footer_links"]);
  const socialLinks = getSiteFooterLinks(site["social_links"]);

  useEffect(() => {
    const channel = supabase
      .channel("wisora-site-content")
      .on("postgres_changes", { event: "*", schema: "public", table: "content" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["store"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["store"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["account"] });
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Wisora live updates could not connect.", status);
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  useEffect(() => {
    const root = document.documentElement;
    for (const [key, token] of [
      ["primary", "--primary"],
      ["secondary", "--secondary"],
      ["background", "--background"],
      ["text", "--foreground"],
      ["accent", "--accent"],
    ] as const) {
      if (typeof site[key] === "string" && /^#[0-9a-f]{6}$/i.test(site[key]))
        root.style.setProperty(token, site[key]);
    }
    if (
      ["Avenir Next", "SF Pro", "Segoe UI", "DM Sans", "Manrope", "Georgia"].includes(site["font"])
    ) {
      root.style.setProperty("--font-sans", `${site["font"]}, sans-serif`);
      root.style.setProperty("--font-display", `${site["font"]}, sans-serif`);
    }
    const favicon = safeImageUrl(site["favicon_url"]);
    if (favicon) {
      let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!icon) {
        icon = document.createElement("link");
        icon.rel = "icon";
        document.head.append(icon);
      }
      icon.href = favicon;
    }
    if (pathname === "/" && typeof site["browser_title"] === "string" && site["browser_title"]) {
      document.title = site["browser_title"];
    }
    if (
      pathname === "/" &&
      typeof site["seo_description"] === "string" &&
      site["seo_description"]
    ) {
      const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (description) description.content = site["seo_description"];
    }
    const socialImage = safeImageUrl(site["social_image_url"]);
    if (socialImage) {
      for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
        let meta = document.querySelector<HTMLMetaElement>(selector);
        if (!meta) {
          meta = document.createElement("meta");
          if (selector.includes("og:")) meta.setAttribute("property", "og:image");
          else meta.name = "twitter:image";
          document.head.append(meta);
        }
        meta.content = socialImage;
      }
    }
  }, [
    pathname,
    site["primary"],
    site["secondary"],
    site["background"],
    site["text"],
    site["accent"],
    site["font"],
    site["favicon_url"],
    site["browser_title"],
    site["seo_description"],
    site["social_image_url"],
  ]);

  return (
    <>
      <header className="site-header">
        <div className="container-w flex h-full items-center justify-between">
          <Brand />
          <nav className="desktop-nav" aria-label="Main navigation">
            {navigation.map((item) => (
              <Link key={item.path} to={item.path}>
                {item.label}
              </Link>
            ))}
            {user?.email?.toLowerCase() === WISORA_ADMIN_EMAIL && <Link to="/admin">Admin</Link>}
          </nav>
          <div className="header-tools">
            <Button variant="ghost" size="icon" asChild aria-label="Search resources">
              <Link to="/life">
                <Search size={19} />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" asChild aria-label={`Cart, ${cart.length} items`}>
              <Link to="/cart" className="relative">
                <ShoppingBag size={19} />
                {cart.length > 0 && (
                  <span className="absolute right-0 top-0 text-xs text-primary">{cart.length}</span>
                )}
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              asChild
              aria-label="Your account"
              className="header-account"
            >
              <Link to="/library">
                <User size={19} />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <div className="container-w">
          <div className="footer-main">
            <div>
              <Brand />
              <p className="mt-4 text-sm text-muted-foreground">{site["footer"]}</p>
              {socialLinks.length > 0 && (
                <nav className="site-social-links" aria-label="Social links">
                  {socialLinks.map((link) => (
                    <a
                      key={`${link.label}-${link.href}`}
                      href={link.href}
                      rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                    >
                      {link.label}
                    </a>
                  ))}
                </nav>
              )}
            </div>
            <nav className="footer-links" aria-label="Footer links">
              <div>
                <strong>Explore</strong>
                {footerLinks.map((link) => (
                  <a key={`${link.label}-${link.href}`} href={link.href}>
                    {link.label}
                  </a>
                ))}
              </div>
            </nav>
          </div>
          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} {site["name"]}.{" "}
              {site["copyright"] || "All rights reserved."}
            </span>
            <span className="flex items-center gap-2">
              Made for real life. Built for what’s next. <ArrowUpRight size={13} />
            </span>
          </div>
        </div>
      </footer>
      <nav className="mobile-nav" aria-label="Primary mobile navigation">
        {navigation.map((item) => {
          const Icon = navIcon(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              activeOptions={{ exact: item.path === "/" }}
              aria-label={item.label}
            >
              <span className="mobile-nav-icon">
                <Icon />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
