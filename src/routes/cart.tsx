import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { StoreShell } from "@/components/store-shell";
import { ProductCover } from "@/components/products";
import { Button } from "@/components/ui/button";
import { useStoreContext } from "@/components/store-context";
import { storeQuery, pageHead, money } from "@/lib/store-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { getAccount } from "@/lib/store.functions";
import { hasPaidProductPurchase } from "@/lib/download-access";
export const Route = createFileRoute("/cart")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storeQuery),
  head: () =>
    pageHead("Your cart", "Your next practical advantage is waiting in your Wisora cart."),
  component: Cart,
});
function Cart() {
  const { cart, remove, user, ready } = useStoreContext();
  const { data } = useSuspenseQuery(storeQuery);
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => getAccount(),
    enabled: ready && Boolean(user),
  });
  const purchasedIds = new Set(
    cart
      .filter(
        (product) =>
          user && account.data && hasPaidProductPurchase(account.data.orders, product.id),
      )
      .map((product) => product.id),
  );
  const purchaseCheckPending = !ready || (Boolean(user) && account.isPending);
  const purchaseCheckFailed = Boolean(user) && account.isError;
  useEffect(() => {
    for (const p of cart) {
      const current = data.products.find((item) => item.id === p.id);
      if (!current || !current.published || current.is_sample || current.price <= 0) remove(p.id);
    }
  }, [cart, data.products, remove]);
  return (
    <StoreShell>
      <section className="container-w section">
        <span className="eyebrow">YOUR NEXT LITTLE ADVANTAGE</span>
        <h1 className="text-3xl font-semibold mt-4">Your cart</h1>
        {!cart.length ? (
          <div className="empty-state mt-8">
            <ShoppingBag size={36} />
            <h2>A little room for something useful.</h2>
            <p>Your cart is empty. Find a resource for your next step.</p>
            <Button asChild className="mt-5">
              <Link to="/life">
                Explore resources
                <ArrowRight />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="cart-layout">
            <div>
              {cart.map((p) => (
                <div key={p.id} className="cart-item">
                  <ProductCover product={p} />
                  <div className="flex-1">
                    <Link to="/product/$slug" params={{ slug: p.slug }} className="font-semibold">
                      {p.title}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-2">{p.format}</p>
                    <p className="text-sm mt-3">
                      {p.is_sample ? "Launch preview · Price to be announced" : money(p.price)}
                    </p>
                    {purchasedIds.has(p.id) && (
                      <p className="text-xs text-primary mt-2">
                        Already purchased · Download in{" "}
                        <Link to="/library" className="underline">
                          My Library
                        </Link>
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${p.title}`}
                    onClick={() => remove(p.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
            <div className="order-summary">
              <h2 className="text-xl font-semibold">Order summary</h2>
              <div className="row-list">
                <span>Subtotal</span>
                <strong>
                  {cart.some((p) => p.is_sample)
                    ? "Not yet priced"
                    : money(cart.reduce((n, p) => n + p.price, 0))}
                </strong>
              </div>
              <p className="text-sm text-muted-foreground leading-7 my-5">
                One purchase per digital resource. Your downloads will be available in My Library.
              </p>
              {purchaseCheckFailed && (
                <p className="status-note mb-4" role="alert">
                  We couldn’t verify your purchase history. Refresh before continuing.
                </p>
              )}
              {purchasedIds.size > 0 && (
                <p className="status-note mb-4">
                  Remove already-purchased resources before checking out.
                </p>
              )}
              {purchaseCheckPending || purchaseCheckFailed || purchasedIds.size > 0 ? (
                <Button size="lg" className="w-full" disabled>
                  {purchaseCheckPending
                    ? "Checking purchases…"
                    : "Remove purchased items to continue"}
                </Button>
              ) : (
                <Button asChild size="lg" className="w-full">
                  <Link to="/checkout">
                    Continue to checkout
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </section>
    </StoreShell>
  );
}
