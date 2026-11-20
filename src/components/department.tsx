import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search, BookOpen, Code2 } from "lucide-react";
import { StoreShell } from "./store-shell";
import { ProductCard } from "./products";
import { Button } from "./ui/button";
import { contentOf, storeQuery } from "@/lib/store-query";

export function Department({ kind }: { kind: "life" | "tech" }) {
  const { data } = useSuspenseQuery(storeQuery);
  const info = contentOf(data, kind);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All resources");
  const categories = Array.isArray(info["categories"]) ? info["categories"] : ["All resources"];
  const products = data.products.filter(
    (p) =>
      p.department === kind &&
      (category === "All resources" || p.category === category) &&
      `${p.title} ${p.subtitle}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <StoreShell>
      <section className={`page-top ${kind}`}>
        <img
          className="department-banner"
          src={
            typeof info["image"] === "string" && info["image"]
              ? info["image"]
              : kind === "life"
                ? "/images/wisora-life-writing.jpg"
                : "/images/wisora-tech.jpg"
          }
          alt={
            kind === "life" ? "Wisora Life practical resources" : "Wisora Tech developer resources"
          }
          loading="eager"
        />
        <div className="container-w page-top-copy">
          <span className="eyebrow">
            {kind === "life" ? "THE HUMAN SIDE" : "THE TECHNICAL SIDE"}
          </span>
          <h1>{info["name"]}</h1>
          <p>{info["description"]}</p>
        </div>
      </section>
      <section className="section container-w">
        <div className="filter-row">
          <div className="filter-chips">
            {categories.map((categoryName: string) => (
              <Button
                key={categoryName}
                variant={category === categoryName ? "default" : "outline"}
                onClick={() => setCategory(categoryName)}
              >
                {categoryName}
              </Button>
            ))}
          </div>
          <label className="search-field">
            <Search />
            <input
              className="field"
              aria-label="Search resources"
              placeholder="Find your next resource…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {products.length ? (
          <>
            <p className="text-xs text-muted-foreground mb-6">
              {products.length} resource{products.length !== 1 ? "s" : ""}
            </p>
            <div className="product-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">
            {kind === "life" ? <BookOpen size={35} /> : <Code2 size={35} />}
            <h2>
              {query || category !== "All resources"
                ? "No matching resources"
                : "Good things are in the works."}
            </h2>
            <p>
              {query
                ? "Try a different search or category."
                : "Our next collection is being thoughtfully prepared."}
            </p>
            {(query || category !== "All resources") && (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setCategory("All resources");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </section>
    </StoreShell>
  );
}
