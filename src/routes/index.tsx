import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Code2,
  ShieldCheck,
  Download,
  Check,
  Compass,
  ShoppingBag,
  Library,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreShell } from "@/components/store-shell";
import { ProductCard } from "@/components/products";
import { storeQuery, contentOf, pageHead } from "@/lib/store-query";
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storeQuery),
  head: () =>
    pageHead(
      "Knowledge that works.",
      "Practical guides, thoughtful toolkits, and trusted references from Wisora Life and Wisora Tech.",
    ),
  component: Index,
});
function Index() {
  const { data } = useSuspenseQuery(storeQuery);
  const home = contentOf(data, "home");
  const life = contentOf(data, "life");
  const tech = contentOf(data, "tech");
  const sections = Array.isArray(home["sections"])
    ? home["sections"]
    : ["departments", "featured", "how"];
  return (
    <StoreShell>
      <section className="home-hero">
        <img
          className="hero-photo"
          src={home["image"] || "/images/wisora-community.jpg"}
          alt={
            typeof home["image_alt"] === "string"
              ? home["image_alt"]
              : "Wisora practical resources and learning community"
          }
        />
        <div className="container-w">
          <div className="hero-copy">
            <span className="eyebrow">{home["eyebrow"]}</span>
            <h1>{home["heading"]}</h1>
            <p>{home["description"]}</p>
            <div className="hero-actions">
              <Button size="lg" asChild>
                <Link to="/life">
                  {typeof home["cta"] === "string"
                    ? home["cta"].replace(/Wisora Life/gi, "Billing")
                    : "Explore Billing"}
                  <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/tech">Explore Wisora Tech</Link>
              </Button>
            </div>
            <div className="hero-meta">
              <Check size={14} /> Thoughtfully curated. Ready for real life.
            </div>
          </div>
        </div>
      </section>
      <div className="trust-strip">
        <span>
          <ShieldCheck size={16} />
          Secure checkout
        </span>
        <span>
          <Download size={16} />
          Instant digital access
        </span>
        <span>
          <BookOpen size={16} />
          Practical, not theoretical
        </span>
        <span>
          <Check size={16} />
          Yours to keep
        </span>
      </div>
      {sections.map((section: string) =>
        section === "departments" ? (
          <section className="section container-w" key={section}>
            <div className="section-heading">
              <div>
                <h2>Two worlds. One curious you.</h2>
                <p>Resources for a better everyday. And a smarter way to build.</p>
              </div>
            </div>
            <div className="departments">
              <Link to="/life" className="department-tile">
                <img
                  className="department-tile-image"
                  src={
                    typeof life["image"] === "string" && life["image"]
                      ? life["image"]
                      : "/images/wisora-life-writing.jpg"
                  }
                  alt=""
                  loading="lazy"
                />
                <span className="eyebrow flex items-center gap-2">
                  <BookOpen size={16} />
                  THE HUMAN SIDE
                </span>
                <BookOpen className="department-symbol" size={94} strokeWidth={1} />
                <h3>{life["name"]}</h3>
                <p>
                  Communicate with confidence. Navigate life with clarity. Make every conversation
                  count.
                </p>
                <span className="text-sm font-semibold text-primary flex gap-2 items-center">
                  Explore Life
                  <ArrowRight size={16} />
                </span>
              </Link>
              <Link to="/tech" className="department-tile tech">
                <img
                  className="department-tile-image"
                  src={
                    typeof tech["image"] === "string" && tech["image"]
                      ? tech["image"]
                      : "/images/wisora-tech.jpg"
                  }
                  alt=""
                  loading="lazy"
                />
                <span className="eyebrow flex items-center gap-2">
                  <Code2 size={17} />
                  THE TECHNICAL SIDE
                </span>
                <Code2 className="department-symbol" size={100} strokeWidth={1} />
                <h3>{tech["name"]}</h3>
                <p>Build your skills. Find your reference. Less searching, more creating.</p>
                <span className="text-sm font-semibold text-primary flex gap-2 items-center">
                  Explore Tech
                  <ArrowRight size={16} />
                </span>
              </Link>
            </div>
          </section>
        ) : section === "featured" ? (
          <section className="section container-w border-t border-border" key={section}>
            <div className="section-heading">
              <div>
                <span className="eyebrow">THE WISORA EDIT</span>
                <h2 className="mt-3">Your next little advantage.</h2>
                <p>A closer look at our first practical resource.</p>
              </div>
              <Button variant="link" asChild>
                <Link to="/life">
                  View all
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            <div className="product-grid">
              {data.products
                .filter((p) => p.featured)
                .map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
            </div>
          </section>
        ) : section === "how" ? (
          <section className="how-section" key={section}>
            <div className="container-w">
              <h2 className="text-2xl font-semibold">From a good find to your everyday toolkit.</h2>
              <div className="how-grid">
                {[
                  [
                    Compass,
                    "Find your resource",
                    "Explore a collection and find what speaks to your next step.",
                  ],
                  [
                    ShoppingBag,
                    "Make it yours",
                    "One simple purchase. Secure checkout through Paystack.",
                  ],
                  [
                    Library,
                    "Put it to work",
                    "Find your downloads in My Library, whenever you need them.",
                  ],
                ].map(([Icon, title, copy]) => {
                  const I = Icon as typeof Compass;
                  return (
                    <div key={String(title)}>
                      <I size={24} className="text-primary" />
                      <h3>{String(title)}</h3>
                      <p>{String(copy)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null,
      )}
    </StoreShell>
  );
}
