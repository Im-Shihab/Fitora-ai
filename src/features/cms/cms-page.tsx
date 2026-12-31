import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { fetchPublishedCmsPage } from "./cms-data";
import { Skeleton } from "@/components/ui/skeleton";

export function CmsPageView() {
  const { slug = "" } = useParams();
  const page = useQuery({
    queryKey: ["cms", "page", slug],
    queryFn: ({ signal }) => fetchPublishedCmsPage(slug, signal),
    enabled: Boolean(slug),
    staleTime: 60_000,
    retry: 1,
  });
  if (page.isPending) {
    return <div className="mx-auto max-w-3xl px-4 py-12"><Skeleton className="h-6 w-32" /><Skeleton className="mt-4 h-12 w-2/3" /><Skeleton className="mt-6 h-48 w-full" /></div>;
  }
  if (page.isError) {
    return <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-sm border border-line bg-surface p-8">
        <div className="page-kicker">Fitora</div>
        <h1 className="mt-3 text-3xl font-normal" style={{ fontFamily: "var(--font-editorial)" }}>Page unavailable</h1>
        <p className="mt-3 text-muted">This content page could not be loaded right now. Try again shortly.</p>
        <Link to="/fitora" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft size={16} /> Back to home</Link>
      </div>
    </div>;
  }
  if (!page.data) {
    return <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-sm border border-line bg-surface p-8">
        <div className="page-kicker">Fitora</div>
        <h1 className="mt-3 text-3xl font-normal" style={{ fontFamily: "var(--font-editorial)" }}>Page not found</h1>
        <p className="mt-3 text-muted">This page has not been published yet.</p>
        <Link to="/fitora" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft size={16} /> Back to home</Link>
      </div>
    </div>;
  }
  const paragraphs = page.data.content.split(/\n{2,}/).map(block => block.trim()).filter(Boolean);
  return <article className="mx-auto max-w-3xl px-4 py-10 md:py-14">
    <Link to="/fitora" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted hover:text-brand">
      <ArrowLeft size={14} /> Back to storefront
    </Link>
    <header className="mt-6 border-b border-line pb-7">
      <div className="page-kicker">Fitora / {page.data.page_type}</div>
      <h1 className="mt-3 text-4xl font-normal leading-tight tracking-tight text-foreground md:text-5xl" style={{ fontFamily: "var(--font-editorial)" }}>
        {page.data.title}
      </h1>
    </header>
    <div className="mt-8 rounded-sm border border-line bg-surface p-6 md:p-10">
      <div className="max-w-[65ch] space-y-5 text-[15.5px] leading-8 text-foreground/90 whitespace-pre-line">
        {paragraphs.length ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>{page.data.content}</p>}
      </div>
    </div>
    <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs font-semibold uppercase tracking-[0.09em]">
      <Link to="/fitora/shop" className="inline-flex items-center gap-2 text-brand hover:underline">Explore the collection <ArrowRight size={14} /></Link>
      <Link to="/fitora/account/messages" className="text-muted hover:text-brand">Need help? Contact support</Link>
    </footer>
  </article>;
}
