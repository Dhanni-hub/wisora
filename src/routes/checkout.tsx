import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, ArrowLeft, Download, LoaderCircle } from "lucide-react";
import { StoreShell } from "@/components/store-shell";
import { useStoreContext } from "@/components/store-context";
import { Button } from "@/components/ui/button";
import { storeQuery, pageHead, money } from "@/lib/store-query";
import { useServerFn } from "@tanstack/react-start";
import { getDownload, initiateCheckout, verifyPayment } from "@/lib/store.functions";
import { useEffect, useState } from "react";
import { toast } from "sonner";
export const Route = createFileRoute("/checkout")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storeQuery),
  head: () => pageHead("Secure checkout", "Secure Wisora digital resource checkout."),
  component: Checkout,
});
function Checkout() {
  const { cart, user } = useStoreContext();
  const initiate = useServerFn(initiateCheckout);
  const verify = useServerFn(verifyPayment);
  const download = useServerFn(getDownload);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [busy, setBusy] = useState(false);
  const [downloadingProductId, setDownloadingProductId] = useState<string | null>(null);
  const [verifiedOrderId, setVerifiedOrderId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "paid" | "failed" | "pending">("idle");
  useEffect(() => {
    setEmail(user?.email ?? "");
  }, [user?.email]);
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference) return;
    setStatus("pending");
    verify({ data: { reference } })
      .then((result) => {
        if (result.status === "paid") {
          setVerifiedOrderId(result.orderId);
          setStatus("paid");
        } else {
          setVerifiedOrderId(null);
          setStatus("failed");
        }
      })
      .catch(() => {
        setVerifiedOrderId(null);
        setStatus("failed");
      });
  }, [verify]);
  async function downloadProduct(productId: string) {
    if (!verifiedOrderId) return;
    setDownloadingProductId(productId);
    try {
      const files = await download({ data: { orderId: verifiedOrderId, productId } });
      if (!files.length) {
        toast.error("No downloadable files are attached to this product yet.");
        return;
      }
      files.forEach((file) => {
        const anchor = document.createElement("a");
        anchor.href = file.url;
        anchor.download = file.name;
        anchor.rel = "noreferrer";
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download unavailable");
    } finally {
      setDownloadingProductId(null);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.error("Sign in before checkout.");
      return;
    }
    if (!cart.length) {
      toast.error("Your cart is empty.");
      return;
    }
    setBusy(true);
    try {
      const result = await initiate({
        data: { productIds: cart.map((p) => p.id), fullName: name, email },
      });
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start checkout");
    } finally {
      setBusy(false);
    }
  }
  return (
    <StoreShell>
      <section className="container-w section">
        <Button variant="link" className="px-0" asChild>
          <Link to="/cart">
            <ArrowLeft />
            Back to cart
          </Link>
        </Button>
        <h1 className="text-3xl mt-5 font-semibold">Secure checkout</h1>
        <div className="cart-layout">
          <div>
            <h2 className="text-xl font-semibold mb-6">Your details</h2>
            <form className="form-stack" onSubmit={submit}>
              <label>
                <span className="label">Full name</span>
                <input
                  className="field"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  placeholder="Your full name"
                />
              </label>
              <label>
                <span className="label">Email address</span>
                <input
                  className="field"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
              <Button
                type="submit"
                disabled={busy || status === "paid" || !cart.length || !user}
                size="lg"
              >
                {busy ? (
                  <>
                    <LoaderCircle className="animate-spin" />
                    Starting Paystack
                  </>
                ) : (
                  <>
                    <ShieldCheck />
                    Continue to Paystack
                  </>
                )}
              </Button>
            </form>
            {status === "paid" && (
              <div className="status-note mt-7">
                <strong>Payment confirmed.</strong>
                <br />
                Your resources are now available in My Library.
                {verifiedOrderId && (
                  <div className="mt-4">
                    <p className="mb-3">Download your purchased files:</p>
                    {cart
                      .filter((product) => !product.is_sample)
                      .map((product) => (
                        <div className="row-list" key={product.id}>
                          <span>{product.title}</span>
                          <Button
                            variant="outline"
                            disabled={downloadingProductId !== null}
                            onClick={() => downloadProduct(product.id)}
                          >
                            {downloadingProductId === product.id ? (
                              <LoaderCircle className="animate-spin" />
                            ) : (
                              <Download />
                            )}
                            {downloadingProductId === product.id ? "Preparing…" : "Download files"}
                          </Button>
                        </div>
                      ))}
                    <Button asChild variant="link" className="mt-3 px-0">
                      <Link to="/library">Open My Library</Link>
                    </Button>
                  </div>
                )}
              </div>
            )}
            {status === "failed" && (
              <div className="status-note mt-7">
                <strong>Payment not confirmed.</strong>
                <br />
                No download access was granted. You may return to your cart and try again.
              </div>
            )}
            {status === "pending" && (
              <div className="status-note mt-7">
                <strong>Verifying payment…</strong>
              </div>
            )}
            {!user && (
              <Button asChild variant="outline" className="mt-5">
                <Link to="/auth">Sign in for your library</Link>
              </Button>
            )}
          </div>
          <div className="order-summary">
            <h2 className="text-xl font-semibold mb-4">Order summary</h2>
            {cart.length ? (
              cart.map((p) => (
                <div className="row-list" key={p.id}>
                  <span>{p.title}</span>
                  <span className="text-xs">{p.is_sample ? "Coming soon" : money(p.price)}</span>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground">Your cart is empty.</p>
            )}
            <p className="text-xs text-muted-foreground mt-4 leading-6">
              Final prices and availability are checked on the server. Downloads are released only
              after verified payment.
            </p>
          </div>
        </div>
      </section>
    </StoreShell>
  );
}
