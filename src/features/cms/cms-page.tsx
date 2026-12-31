import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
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
    return <div className="mx-auto max-w-3xl px-4 py-12"><Skeleton className="h-10 w-2/3" /><Skeleton className="mt-4 h-36 w-full" /></div>;
  }
  if (page.isError) {
    return <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="page-kicker">Fitora</div>
      <h1 className="mt-2 text-3xl">Page unavailable</h1>
      <p className="mt-3 text-muted">This content page could not be loaded right now. Try again shortly.</p>
      <Link to="/fitora" className="mt-6 inline-flex items-center gap-2 text-brand"><ArrowLeft size={16} /> Back to home</Link>
    </div>;
  }
  if (!page.data) {
    return <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="page-kicker">Fitora</div>
      <h1 className="mt-2 text-3xl">Page not found</h1>
      <p className="mt-3 text-muted">This page has not been published yet.</p>
      <Link to="/fitora" className="mt-6 inline-flex items-center gap-2 text-brand"><ArrowLeft size={16} /> Back to home</Link>
    </div>;
  }
  return <article className="mx-auto max-w-3xl px-4 py-12">
    <Link to="/fitora" className="inline-flex items-center gap-2 text-sm text-muted hover:text-brand"><ArrowLeft size={15} /> Back to storefront</Link>
    <div className="page-kicker mt-6">Fitora / {page.data.page_type}</div>
    <h1 className="mt-2 text-4xl font-normal tracking-tight">{page.data.title}</h1>
    <div className="mt-6 space-y-4 whitespace-pre-line text-base leading-7 text-foreground/90">
      {page.data.content}
    </div>
  </article>;
}
