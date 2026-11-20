import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, FileText, ShoppingBag } from "lucide-react";
import { StoreShell } from "@/components/store-shell";
import { ProductCover } from "@/components/products";
import { Button } from "@/components/ui/button";
import { useStoreContext } from "@/components/store-context";
import { storeQuery, pageHead, money } from "@/lib/store-query";
import { getAccount } from "@/lib/store.functions";
import { hasPaidProductPurchase } from "@/lib/download-access";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(storeQuery);
    const product = data.products.find((item) => item.slug === params.slug);
    if (!product) throw notFound();
    return product;
  },
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.seo_title || loaderData?.title || "Resource unavailable",
      loaderData?.seo_description || loaderData?.subtitle || "Explore practical Wisora resources.",
    ),
  component: ProductPage,
});

function ProductPage() {
  const product = Route.useLoaderData();
  const { add, user, ready } = useStoreContext();
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => getAccount(),
    enabled: ready && Boolean(user),
  });
  const alreadyPurchased = Boolean(
    user && account.data && hasPaidProductPurchase(account.data.orders, product.id),
  );
  const purchaseStatusLoading = !ready || (Boolean(user) && account.isPending);
  const purchaseStatusFailed = Boolean(user) && account.isError;
  const purchaseDisabled =
    product.is_sample || alreadyPurchased || purchaseStatusLoading || purchaseStatusFailed;
  const originalPrice = product.original_price;
  const hasDiscount = !product.is_sample && originalPrice !== null && originalPrice > product.price;

  function buyNow() {
    if (!purchaseDisabled) add(product);
  }

  return (
    <StoreShell>
      <div className="container-w">
        <Button variant="link" asChild className="mt-6 px-0">
          <Link to={product.department === "life" ? "/life" : "/tech"}>
            <ArrowLeft />
            Back to {product.department === "life" ? "Billing" : "Tech"}
          </Link>
        </Button>

        <div className="product-detail">
          <ProductCover product={product} />
          <div className="product-detail-copy">
            <div className="flex flex-wrap gap-2">
              <span className="eyebrow">
                {product.department === "tech" ? "TECHNICAL RESOURCE" : "PRACTICAL RESOURCE"}
              </span>
              {product.featured && <span className="product-detail-tag">Featured</span>}
              {product.bestseller && <span className="product-detail-tag">Bestseller</span>}
              {product.is_sample && <span className="product-detail-tag">Preview</span>}
            </div>

            <h1>{product.title}</h1>
            {product.subtitle && <p className="product-subtitle">{product.subtitle}</p>}

            <div className="course-buy-box">
              <div>
                <small>Department</small>
                <strong>{product.department === "life" ? "Wisora Life" : "Wisora Tech"}</strong>
              </div>
              <div>
                <small>Category</small>
                <strong>{product.category}</strong>
              </div>
              <div>
                <small>File format</small>
                <strong>{product.format || "Digital resource"}</strong>
              </div>
              <div>
                <small>{product.is_sample ? "Availability" : "Price"}</small>
                {product.is_sample ? (
                  <strong>Coming soon</strong>
                ) : (
                  <span className="product-price">
                    <strong>{money(product.price)}</strong>
                    {hasDiscount && (
                      <>
                        <del>{money(originalPrice ?? product.price)}</del>
                        <small className="product-savings">
                          Save {money((originalPrice ?? product.price) - product.price)}
                        </small>
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>

            {product.description && (
              <div className="product-description">
                <h2>About this resource</h2>
                <p>{product.description}</p>
              </div>
            )}

            {Array.isArray(product.includes) && product.includes.length > 0 && (
              <section className="product-includes">
                <h2>What you will receive</h2>
                <ul>
                  {product.includes.map((item, index) => (
                    <li key={`${item}-${index}`}>
                      <Check size={17} className="text-primary shrink-0" />
                      <span>{String(item)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="product-delivery-note">
              <FileText size={16} />
              Private digital files are available in My Library after payment is verified.
            </p>

            {product.is_sample && (
              <p className="status-note mt-5">
                This is a preview listing and is not currently available to purchase.
              </p>
            )}
            {alreadyPurchased && (
              <p className="status-note mt-5">
                You already own this resource. Download it from My Library.
              </p>
            )}
            {purchaseStatusLoading && user && (
              <p className="status-note mt-5">Checking your previous purchases…</p>
            )}
            {purchaseStatusFailed && (
              <p className="status-note mt-5" role="alert">
                We couldn’t check your purchase history. Refresh this page before trying to buy.
              </p>
            )}

            <div className="hero-actions">
              {alreadyPurchased ? (
                <Button size="lg" asChild>
                  <Link to="/library">Download from My Library</Link>
                </Button>
              ) : (
                <>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => add(product)}
                    disabled={purchaseDisabled}
                  >
                    <ShoppingBag />
                    Add to cart
                  </Button>
                  <Button size="lg" asChild disabled={purchaseDisabled}>
                    <Link to="/checkout" onClick={buyNow}>
                      {product.is_sample
                        ? "Checkout unavailable"
                        : purchaseStatusLoading && user
                          ? "Checking purchase…"
                          : "Buy this resource"}
                      <ArrowLeft className="rotate-180" />
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
