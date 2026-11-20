import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Plus, Save, ArrowLeft, Archive, ArchiveRestore } from "lucide-react";
import { StoreShell } from "@/components/store-shell";
import { Button } from "@/components/ui/button";
import { getAdmin, saveContent, saveProduct } from "@/lib/store.functions";
import { storeQuery, pageHead, money, type Product } from "@/lib/store-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DEFAULT_FOOTER_LINKS, DEFAULT_SITE_NAVIGATION } from "@/lib/site-navigation";
const adminQuery = { queryKey: ["admin"], queryFn: () => getAdmin() };
export const Route = createFileRoute("/_authenticated/admin")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(storeQuery);
    await context.queryClient.ensureQueryData(adminQuery);
  },
  head: () =>
    pageHead("Store administration", "Manage Wisora products, website content and commerce."),
  component: Admin,
});
const emptyProduct = {
  slug: "",
  title: "",
  subtitle: "",
  description: "",
  department: "life",
  category: "Communication",
  price: 0,
  original_price: null as number | null,
  cover_url: "",
  format: "PDF",
  includes: [] as string[],
  featured: false,
  bestseller: false,
  published: false,
  is_sample: true,
  seo_title: "",
  seo_description: "",
};
const PRIVATE_COVER_PREFIX = "private-storage://product-covers/";
const LIFE_CATEGORIES = [
  "All resources",
  "Social intelligence & presence",
  "Communication & conversation",
  "Online communication & networking",
  "Relationships & difficult conversations",
  "Professional & everyday communication",
];
function initialContentDraft(key: string, value: unknown): Record<string, any> {
  const defaults: Record<string, Record<string, unknown>> = {
    site: {
      browser_title: "Wisora — Knowledge that works.",
      seo_description: "Practical digital resources for life and technology.",
      logo_url: "",
      favicon_url: "",
      social_image_url: "",
      secondary: "#eff5f0",
      navigation: DEFAULT_SITE_NAVIGATION.map((item) => `${item.label}|${item.path}`),
      footer_links: DEFAULT_FOOTER_LINKS,
      social_links: [],
      copyright: "All rights reserved.",
    },
    home: { image: "/images/wisora-community.jpg" },
    life: {
      image: "/images/wisora-life-writing.jpg",
      categories: LIFE_CATEGORIES,
    },
    tech: { image: "/images/wisora-tech.jpg" },
  };
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const draft = { ...(defaults[key] ?? {}), ...record };
  if (key === "life" && Array.isArray(record["categories"])) {
    const savedCategories = record["categories"].filter(
      (category): category is string => typeof category === "string",
    );
    draft["categories"] = [
      ...LIFE_CATEGORIES,
      ...savedCategories.filter((category) => !LIFE_CATEGORIES.includes(category)),
    ];
  }
  return draft;
}
function Admin() {
  const { data } = useSuspenseQuery(adminQuery);
  const { data: storeData } = useSuspenseQuery(storeQuery);
  const client = useQueryClient();
  const save = useServerFn(saveContent);
  const saveP = useServerFn(saveProduct);
  const [tab, setTab] = useState("Overview");
  const [editing, setEditing] = useState<string | null>(null);
  const [editingPublished, setEditingPublished] = useState(true);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [product, setProduct] = useState<(typeof emptyProduct & { id?: string }) | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      if (coverPreview?.startsWith("blob:")) URL.revokeObjectURL(coverPreview);
    },
    [coverPreview],
  );
  const coverPreviewUrl = product
    ? (coverPreview ??
      (product.cover_url.startsWith("private-storage://")
        ? storeData.products.find((item) => item.id === product.id)?.cover_url
        : product.cover_url))
    : null;
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["admin"] }),
      client.invalidateQueries({ queryKey: ["store"] }),
    ]);
  }
  async function savePage() {
    if (!editing) return;
    setBusy(true);
    try {
      const current = data.content.find((c) => c.key === editing);
      await save({
        data: {
          key: editing,
          kind: current?.kind ?? "page",
          data: draft,
          published: editingPublished,
        },
      });
      await refresh();
      toast.success("Website content saved");
      setEditing(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save");
    } finally {
      setBusy(false);
    }
  }
  async function saveResource() {
    if (!product) return;
    setBusy(true);
    try {
      const result = await saveP({ data: { ...product, includes: product.includes } });
      await refresh();
      toast.success(product.published ? "Resource saved and published" : "Resource saved as draft");
      setProduct({ ...product, id: result.id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save");
    } finally {
      setBusy(false);
    }
  }
  async function uploadFiles(selected: FileList | null) {
    if (!product?.id) {
      toast.error("Save this product before attaching its files.");
      return;
    }
    if (!selected?.length) return;
    const allowedExtensions =
      /\.(pdf|zip|epub|doc|docx|xls|xlsx|ppt|pptx|txt|md|csv|png|jpg|jpeg)$/i;
    const files = Array.from(selected);
    const invalid = files.filter(
      (file) => !allowedExtensions.test(file.name) || file.size > 50 * 1024 * 1024,
    );
    const valid = files.filter(
      (file) => allowedExtensions.test(file.name) && file.size <= 50 * 1024 * 1024,
    );
    if (invalid.length)
      toast.error(
        `${invalid.length} file(s) were skipped: use PDF, ZIP, EPUB, Office, text or image files under 50 MB.`,
      );
    if (!valid.length) return;
    setBusy(true);
    const failed: string[] = [];
    try {
      for (const file of valid) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${product.id}/${crypto.randomUUID()}-${safeName}`;
        const { error } = await supabase.storage
          .from("wisora-files")
          .upload(path, file, { contentType: file.type || undefined });
        if (error) {
          failed.push(`${file.name}: ${error.message}`);
          continue;
        }
        const row = await supabase
          .from("product_files")
          .insert({ product_id: product.id, name: file.name, path });
        if (row.error) {
          const cleanup = await supabase.storage.from("wisora-files").remove([path]);
          failed.push(
            `${file.name}: ${row.error.message}${cleanup.error ? `; uploaded file cleanup failed: ${cleanup.error.message}` : ""}`,
          );
        }
      }
      await refresh();
      if (failed.length) toast.error(`Some files could not be attached: ${failed.join("; ")}`);
      else toast.success(`${valid.length} private file(s) attached to this product`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to attach product files.");
    } finally {
      setBusy(false);
    }
  }
  async function uploadCover(file: File | null) {
    if (!product?.id) {
      toast.error("Save the product before uploading its cover.");
      return;
    }
    if (!file) return;
    if (!/\.(png|jpe?g|webp|avif)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      toast.error("Choose a PNG, JPG, WEBP, or AVIF image up to 5 MB.");
      return;
    }
    setBusy(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `product-covers/${product.id}/${crypto.randomUUID()}-${safeName}`;
    let uploaded = false;
    let saved = false;
    try {
      const upload = await supabase.storage
        .from("wisora-files")
        .upload(path, file, { contentType: file.type || undefined });
      if (upload.error) throw new Error(upload.error.message);
      uploaded = true;
      const updatedProduct = {
        ...product,
        cover_url: `private-storage://${path}`,
      };
      await saveP({ data: updatedProduct });
      saved = true;
      setProduct(updatedProduct);
      setCoverPreview(URL.createObjectURL(file));

      const previousPath = product.cover_url.startsWith(PRIVATE_COVER_PREFIX)
        ? product.cover_url.slice("private-storage://".length)
        : null;
      if (previousPath && previousPath !== path) {
        const cleanup = await supabase.storage.from("wisora-files").remove([previousPath]);
        if (cleanup.error) {
          toast.error(
            `Cover saved, but the previous cover could not be removed: ${cleanup.error.message}`,
          );
        }
      }

      try {
        await refresh();
        toast.success("Cover image uploaded and saved");
      } catch (error) {
        toast.error(
          error instanceof Error
            ? `Cover saved, but the site preview could not refresh: ${error.message}`
            : "Cover saved, but the site preview could not refresh.",
        );
      }
    } catch (error) {
      let cleanupMessage = "";
      if (uploaded && !saved) {
        const cleanup = await supabase.storage.from("wisora-files").remove([path]);
        if (cleanup.error)
          cleanupMessage = ` Uploaded file cleanup failed: ${cleanup.error.message}`;
      }
      toast.error(
        `${error instanceof Error ? error.message : "Unable to upload the cover image."}${cleanupMessage}`,
      );
    } finally {
      setBusy(false);
    }
  }
  const paid = data.orders.filter((o) => o.status === "paid");
  const sections = [
    "Overview",
    "Products",
    "Website identity",
    "Homepage",
    "Navigation & footer",
    "Departments",
    "Pages",
    "Orders",
    "Customers",
    "Downloads",
    "Audit log",
    "Setup",
  ];
  const contentKeys =
    tab === "Website identity" || tab === "Navigation & footer"
      ? ["site"]
      : tab === "Homepage"
        ? ["home"]
        : tab === "Departments"
          ? ["life", "tech"]
          : data.content.filter((c) => c.kind === "page").map((c) => c.key);
  return (
    <StoreShell>
      <div className="container-w admin-layout">
        <aside>
          <span className="eyebrow">WISORA ADMIN</span>
          <h2 className="text-lg font-semibold my-5">Your store, in your hands.</h2>
          <nav className="admin-nav">
            {sections.map((item) => (
              <Button
                key={item}
                variant={tab === item ? "secondary" : "ghost"}
                className="justify-start"
                onClick={() => {
                  setTab(item);
                  setEditing(null);
                  setProduct(null);
                  setCoverPreview(null);
                }}
              >
                {item}
              </Button>
            ))}
          </nav>
        </aside>
        <section>
          <div className="section-heading">
            <div>
              <span className="eyebrow">STORE MANAGEMENT</span>
              <h1 className="text-3xl font-semibold mt-3">{tab}</h1>
            </div>
            {tab === "Products" && !product && (
              <Button
                onClick={() => {
                  setCoverPreview(null);
                  setProduct({ ...emptyProduct });
                }}
              >
                <Plus />
                New resource
              </Button>
            )}
          </div>
          {tab === "Overview" && (
            <>
              <div className="admin-stats">
                <div>
                  <span className="text-xs text-muted-foreground">Verified revenue</span>
                  <strong>{money(paid.reduce((n, o) => n + o.total, 0))}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Paid orders</span>
                  <strong>{paid.length}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Published resources</span>
                  <strong>{data.products.filter((p) => p.published).length}</strong>
                </div>
              </div>
              <p className="status-note">
                {data.paystackConfigured
                  ? "Paystack server credentials are present. Verify the callback, webhook, and payment migration before accepting live purchases."
                  : "Paystack is not configured. Add server-side PAYSTACK_SECRET_KEY and PAYSTACK_CALLBACK_URL before opening purchases."}{" "}
                Publish final policies, product prices, and downloadable files before opening
                purchases.
              </p>
              <h2 className="text-xl mt-8 mb-4 font-semibold">Recent activity</h2>
              {data.logs.length ? (
                data.logs.slice(0, 5).map((log) => (
                  <div className="row-list" key={log.id}>
                    <span>
                      {log.action} · {log.entity}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">No changes recorded yet.</p>
              )}
            </>
          )}
          {tab === "Products" &&
            (product ? (
              <>
                <Button
                  variant="link"
                  className="px-0 mb-5"
                  onClick={() => {
                    setCoverPreview(null);
                    setProduct(null);
                  }}
                >
                  <ArrowLeft />
                  All resources
                </Button>
                <form
                  className="admin-editor"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveResource();
                  }}
                >
                  {[
                    "title",
                    "slug",
                    "subtitle",
                    "description",
                    "category",
                    "cover_url",
                    "format",
                    "seo_title",
                    "seo_description",
                  ].map((key) => (
                    <label key={key}>
                      <span className="label capitalize">{key.replaceAll("_", " ")}</span>
                      {key === "navigation" && (
                        <span className="mb-2 block text-xs text-muted-foreground">
                          One per line as Label|/route. The four mobile destinations stay fixed to
                          Home, Billing, Wisora Tech, and My Library.
                        </span>
                      )}
                      {["footer_links", "social_links"].includes(key) && (
                        <span className="mb-2 block text-xs text-muted-foreground">
                          One per line as Label|URL. Use a /path, https:// URL, or mailto: link.
                        </span>
                      )}
                      {key === "cover_url" && (
                        <span className="mb-2 block text-xs text-muted-foreground">
                          Paste a public HTTPS image URL or upload a cover below.
                        </span>
                      )}
                      {["logo_url", "favicon_url", "social_image_url", "image"].includes(key) && (
                        <span className="mb-2 block text-xs text-muted-foreground">
                          Use a site-relative image path or a public HTTPS image URL.
                        </span>
                      )}
                      {key === "description" ? (
                        <textarea
                          className="field"
                          value={String(product[key as keyof typeof product] ?? "")}
                          onChange={(e) => setProduct({ ...product, [key]: e.target.value })}
                        />
                      ) : (
                        <input
                          className="field"
                          required={key === "title" || key === "slug"}
                          value={String(product[key as keyof typeof product] ?? "")}
                          onChange={(e) => setProduct({ ...product, [key]: e.target.value })}
                        />
                      )}
                    </label>
                  ))}
                  <label>
                    <span className="label">Department</span>
                    <select
                      className="field"
                      value={product.department}
                      onChange={(e) => setProduct({ ...product, department: e.target.value })}
                    >
                      <option value="life">Wisora Life</option>
                      <option value="tech">Wisora Tech</option>
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <label>
                      <span className="label">Price (NGN)</span>
                      <input
                        className="field"
                        type="number"
                        min="0"
                        step="0.01"
                        value={product.price / 100}
                        onChange={(e) =>
                          setProduct({
                            ...product,
                            price: Math.round(Number(e.target.value) * 100),
                          })
                        }
                      />
                    </label>
                    <label>
                      <span className="label">Original price (NGN)</span>
                      <input
                        className="field"
                        type="number"
                        min="0"
                        value={
                          product.original_price === null
                            ? ""
                            : Number(product.original_price) / 100
                        }
                        onChange={(e) =>
                          setProduct({
                            ...product,
                            original_price: e.target.value
                              ? Math.round(Number(e.target.value) * 100)
                              : null,
                          })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    <span className="label">Included items (one per line)</span>
                    <textarea
                      className="field"
                      value={product.includes.join("\n")}
                      onChange={(e) =>
                        setProduct({ ...product, includes: e.target.value.split("\n") })
                      }
                    />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Drafts are hidden from the storefront. Publish to show this resource in its
                    department; mark it Featured for the homepage featured section.
                  </p>
                  <div className="flex flex-wrap gap-5">
                    {["published", "featured", "bestseller", "is_sample"].map((key) => (
                      <label className="flex gap-2 items-center text-sm" key={key}>
                        <input
                          type="checkbox"
                          checked={Boolean(product[key as keyof typeof product])}
                          onChange={(e) => setProduct({ ...product, [key]: e.target.checked })}
                        />
                        {key === "published"
                          ? "Published — visible in department"
                          : key === "is_sample"
                            ? "Preview only — not purchasable"
                            : key.replace("_", " ")}
                      </label>
                    ))}
                  </div>
                  <Button disabled={busy} type="submit">
                    <Save />
                    {busy ? "Saving…" : "Save resource"}
                  </Button>
                </form>
                <div className="product-cover-upload mt-8">
                  <h2 className="text-lg font-semibold">Product cover image</h2>
                  <p className="text-sm text-muted-foreground mt-2">
                    Upload a PNG, JPG, WEBP, or AVIF cover (up to 5 MB). It is stored in the private
                    bucket and displayed on public product pages using an expiring view link.
                  </p>
                  {coverPreviewUrl && (
                    <img
                      className="admin-cover-preview mt-4"
                      src={coverPreviewUrl}
                      alt={`${product.title || "Product"} cover preview`}
                    />
                  )}
                  {!product.id && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Save the product first to enable cover uploads.
                    </p>
                  )}
                  <label className="label mt-4">
                    Upload cover image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      className="field mt-2"
                      disabled={busy || !product.id}
                      onChange={(event) => {
                        void uploadCover(event.currentTarget.files?.[0] ?? null);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                </div>
                <div className="product-attachments mt-8">
                  <h2 className="text-lg font-semibold">Product attachments</h2>
                  <p className="text-sm text-muted-foreground mt-2">
                    Attach the customer download files here. PDF is supported; add multiple files if
                    the product includes more than one resource. Files remain private.
                  </p>
                  {!product.id && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Save the product first to enable file attachments.
                    </p>
                  )}
                  <label className="label mt-4">
                    Attach PDF or downloadable files (max 50 MB each)
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.zip,.epub,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg"
                      className="field mt-2"
                      disabled={busy || !product.id}
                      onChange={(e) => {
                        void uploadFiles(e.target.files);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {product.id &&
                    data.files
                      .filter((file) => file.product_id === product.id)
                      .map((file) => (
                        <div className="row-list" key={file.id}>
                          <span className="text-sm">{file.name}</span>
                          <span className="text-xs text-muted-foreground">Private download</span>
                        </div>
                      ))}
                </div>
              </>
            ) : (
              data.products.map((p) => (
                <div className="row-list" key={p.id}>
                  <div>
                    <strong>{p.title}</strong>
                    <p className="text-xs text-muted-foreground mt-2">
                      {p.department} · {p.is_sample ? "Sample" : money(p.price)} ·{" "}
                      {p.published ? "Published" : "Draft"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCoverPreview(null);
                        setProduct({
                          ...p,
                          includes: (Array.isArray(p.includes) ? p.includes : []).map(String),
                          original_price: p.original_price,
                        });
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={
                        p.published ? `Archive ${p.title}` : `Publish or restore ${p.title}`
                      }
                      title={p.published ? "Archive resource" : "Publish or restore resource"}
                      onClick={async () => {
                        const nextPublished = !p.published;
                        const { error } = await supabase
                          .from("products")
                          .update({ published: nextPublished })
                          .eq("id", p.id);
                        if (error) toast.error(error.message);
                        else {
                          await refresh();
                          toast.success(
                            nextPublished ? "Resource published and restored" : "Resource archived",
                          );
                        }
                      }}
                    >
                      {p.published ? <Archive /> : <ArchiveRestore />}
                    </Button>
                  </div>
                </div>
              ))
            ))}
          {["Website identity", "Homepage", "Navigation & footer", "Departments", "Pages"].includes(
            tab,
          ) &&
            (editing ? (
              <>
                <Button variant="link" className="px-0 mb-5" onClick={() => setEditing(null)}>
                  <ArrowLeft />
                  Back
                </Button>
                <form
                  className="admin-editor"
                  onSubmit={(e) => {
                    e.preventDefault();
                    savePage();
                  }}
                >
                  <label className="flex items-center gap-3 rounded-lg border p-4 text-sm">
                    <input
                      type="checkbox"
                      checked={editingPublished}
                      onChange={(e) => setEditingPublished(e.target.checked)}
                    />
                    Publish this content
                  </label>
                  {Object.entries(draft).map(([key, value]) => (
                    <label key={key}>
                      <span className="label capitalize">{key.replaceAll("_", " ")}</span>
                      {Array.isArray(value) ? (
                        <>
                          {key === "categories" && (
                            <span className="mb-2 block text-xs text-muted-foreground">
                              One category per line. These appear as filters on the department page.
                            </span>
                          )}
                          <textarea
                            className="field"
                            aria-label={`${key.replaceAll("_", " ")}; one entry per line`}
                            value={value.join("\n")}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                [key]: e.target.value.split("\n").filter(Boolean),
                              })
                            }
                          />
                        </>
                      ) : typeof value === "boolean" ? (
                        <input
                          type="checkbox"
                          checked={value}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                        />
                      ) : ["body", "description", "seo_description"].includes(key) ? (
                        <textarea
                          className="field"
                          value={String(value)}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        />
                      ) : key === "font" ? (
                        <select
                          className="field"
                          value={String(value)}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        >
                          {[
                            "Avenir Next",
                            "SF Pro",
                            "Segoe UI",
                            "DM Sans",
                            "Manrope",
                            "Georgia",
                          ].map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                        </select>
                      ) : ["primary", "secondary", "accent", "background", "text"].includes(key) ? (
                        <input
                          type="color"
                          value={String(value)}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                          aria-label={key}
                        />
                      ) : (
                        <input
                          className="field"
                          value={String(value)}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        />
                      )}
                    </label>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const key = window.prompt(
                        "New content field key (lowercase, underscores allowed)",
                      );
                      if (key && /^[a-z][a-z0-9_]*$/.test(key) && !(key in draft)) {
                        setDraft({ ...draft, [key]: "" });
                      } else if (key) {
                        toast.error(
                          "Use a new lowercase field key with letters, numbers, or underscores.",
                        );
                      }
                    }}
                  >
                    <Plus />
                    Add content field
                  </Button>
                  {editing === "home" && (
                    <p className="text-xs text-muted-foreground">
                      Section visibility and order: enter departments, featured, and how one per
                      line. Add optional supported fields such as image, eyebrow, heading,
                      description, or cta.
                    </p>
                  )}
                  <Button disabled={busy}>
                    <Save />
                    {busy ? "Saving…" : "Save website changes"}
                  </Button>
                </form>
              </>
            ) : (
              <>
                {contentKeys.map((key) => {
                  const item = data.content.find((c) => c.key === key);
                  return (
                    <div className="row-list" key={key}>
                      <span className="capitalize font-medium">
                        {key}
                        {item?.published === false && (
                          <small className="ml-2 text-muted-foreground">Draft</small>
                        )}
                      </span>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(key);
                          setEditingPublished(item?.published ?? true);
                          setDraft(initialContentDraft(key, item?.data));
                        }}
                      >
                        Edit content
                      </Button>
                    </div>
                  );
                })}
                {tab === "Pages" && (
                  <Button
                    variant="outline"
                    className="mt-5"
                    onClick={() => {
                      const key = window.prompt("Page key (lowercase letters and hyphens)");
                      if (key && /^[a-z-]+$/.test(key)) {
                        setEditing(key);
                        setDraft({ title: "New page", body: "" });
                      }
                    }}
                  >
                    <Plus />
                    Create content page
                  </Button>
                )}
              </>
            ))}
          {tab === "Orders" &&
            (data.orders.length ? (
              data.orders.map((o) => (
                <div className="row-list" key={o.id}>
                  <div>
                    <strong>{o.email}</strong>
                    <p className="text-xs text-muted-foreground mt-2">{o.reference}</p>
                  </div>
                  <span>{money(o.total)}</span>
                  <span className="text-xs">{o.status}</span>
                </div>
              ))
            ) : (
              <p className="status-note">No orders yet. Only real transactions will appear here.</p>
            ))}
          {tab === "Customers" &&
            (data.profiles.length ? (
              data.profiles.map((p) => (
                <div className="row-list" key={p.id}>
                  <span>{p.display_name || "Customer"}</span>
                  <span className="text-xs text-muted-foreground">{p.id.slice(0, 8)}</span>
                </div>
              ))
            ) : (
              <p className="status-note">No customers yet.</p>
            ))}
          {tab === "Downloads" &&
            (data.downloads.length ? (
              data.downloads.map((d) => (
                <div className="row-list" key={d.id}>
                  <span className="text-xs">{d.file_id}</span>
                  <span className="text-xs">{new Date(d.created_at).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="status-note">No downloads recorded.</p>
            ))}
          {tab === "Audit log" &&
            data.logs.map((log) => (
              <div className="row-list" key={log.id}>
                <span>
                  {log.action} · {log.entity}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          {tab === "Setup" && (
            <div className="prose">
              <p>
                <strong>Payments:</strong> Paystack checkout requires PAYSTACK_SECRET_KEY,
                PAYSTACK_CALLBACK_URL, and the payment migrations to be configured and applied. Do
                not enter secret keys in this dashboard.
              </p>
              <p>
                <strong>Files and images:</strong> Save a product, then attach its finished
                downloads under Products. Product covers, logos, favicons, and social images use
                site-relative paths or public HTTPS URLs; private product downloads must use the
                attachment uploader.
              </p>
              <p>
                <strong>Not available yet:</strong> Discounts, bundles, refunds, and additional
                admin role management. Review policy drafts and add your support email before
                opening the store.
              </p>
            </div>
          )}
        </section>
      </div>
    </StoreShell>
  );
}
