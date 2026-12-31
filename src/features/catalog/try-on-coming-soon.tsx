import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./catalog.css";

export function TryOnComingSoonPage() {
  return <section className="try-on-launch-page">
    <span className="page-kicker">Fitora virtual studio</span>
    <div className="try-on-launch-icon"><Sparkles size={24} /></div>
    <h1>Your fitting room is on its way.</h1>
    <p>We’re preparing a more personal way to preview a look. The 3D try-on experience is not available yet; you can still explore the collection and save your favorite pieces.</p>
    <div className="try-on-launch-actions"><Button asChild><Link to="/fitora/shop">Explore the collection <ArrowRight size={16} /></Link></Button><Link to="/fitora/men" className="catalog-text-link">Explore the men’s edit</Link></div>
  </section>;
}
