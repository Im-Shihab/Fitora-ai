import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function PlaceholderPage({ title, description, admin = false, links = [] }: {
  title: string; description: string; admin?: boolean; links?: { to: string; label: string }[];
}) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q");
  return <div className="placeholder-page">
    <div className="page-kicker">{admin ? "Management" : "Fitora / Storefront"}</div>
    <h1>{title}</h1>
    <p>{description}</p>
    {params.slug && <div className="placeholder-detail">Reference <strong>{params.slug}</strong></div>}
    {params.id && <div className="placeholder-detail">Reference <strong>{params.id}</strong></div>}
    {query && <div className="placeholder-detail">Search <strong>{query}</strong></div>}
    <div className="placeholder-note">Page placeholder</div>
    {links.length > 0 && <div className="placeholder-links">{links.map(link =>
      <Link key={link.to} to={link.to}>{link.label} <ArrowRight size={16} /></Link>
    )}</div>}
  </div>;
}

export function NotFoundPage({ admin = false }: { admin?: boolean }) {
  return <div className="placeholder-page">
    <div className="page-kicker">404 / Page not found</div>
    <h1>Page not found.</h1>
    <p>The page you’re looking for doesn’t exist or has moved.</p>
    <div className="placeholder-links"><Link to={admin ? "/fitora/admin" : "/fitora"}>Go to {admin ? "dashboard" : "home"} <ArrowRight size={16} /></Link></div>
  </div>;
}

