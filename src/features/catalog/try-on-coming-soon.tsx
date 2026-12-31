import { Link } from "react-router-dom";
import { ArrowRight, Ruler, Shirt, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./catalog.css";

const studioSteps = [
  {
    icon: Ruler,
    title: "Save your fit profile",
    detail: "Set height, weight, and tone preferences right from any product page.",
  },
  {
    icon: Shirt,
    title: "Choose a Fitora style",
    detail: "Pick from women’s and men’s pieces prepared for studio fitting.",
  },
  {
    icon: Sparkles,
    title: "Preview before you order",
    detail: "Our interactive 3D fitting room is in development and not active yet.",
  },
];

export function TryOnComingSoonPage() {
  return <section className="try-on-launch-page" aria-labelledby="try-on-heading">
    <div className="try-on-studio-copy">
      <div className="try-on-status-row">
        <span className="page-kicker">Fitora virtual studio</span>
        <span className="beta-pill">Coming soon</span>
      </div>
      <h1 id="try-on-heading">Your fitting room is on its way.</h1>
      <p>We’re preparing a more personal way to preview silhouettes before you buy. The 3D try-on engine is not live yet — you can browse the full collection, save favorites, and keep fit notes ready on any product page.</p>
      <div className="try-on-steps" aria-label="How Virtual Try-On will work">
        {studioSteps.map(({ icon: Icon, title, detail }) => (
          <article key={title} className="try-on-step">
            <span className="try-on-step-icon" aria-hidden="true"><Icon size={17} /></span>
            <div>
              <h2>{title}</h2>
              <p>{detail}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="try-on-launch-actions">
        <Button asChild><Link to="/fitora/shop">Explore the collection <ArrowRight size={16} /></Link></Button>
        <Link to="/fitora/men" className="catalog-text-link">Explore the men’s edit</Link>
      </div>
    </div>
    <figure className="try-on-studio-media">
      <img src="/fitora-virtual-fitting-studio.png" alt="Editorial preview of Fitora’s burgundy and warm ivory virtual fitting studio" />
      <figcaption>Studio concept preview · 3D try-on launching soon</figcaption>
    </figure>
  </section>;
}
