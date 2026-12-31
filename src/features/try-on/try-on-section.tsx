import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { TryOnViewerProps } from "./try-on-viewer";

const TryOnViewer = lazy(() => import("./try-on-viewer").then(module => ({ default: module.TryOnViewer })));

class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <div className="viewer-unavailable" role="alert">
      <strong>Preview couldn’t load</strong><p>The viewer is temporarily unavailable. Please try again later.</p>
    </div> : this.props.children;
  }
}

export function TryOnSection({ productId, color }: { productId: string; color: string }) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState("170");
  const [weight, setWeight] = useState("65");
  const [tone, setTone] = useState("medium");
  const [measurements, setMeasurements] = useState<Pick<TryOnViewerProps, "heightCm" | "weightKg" | "skinTone">>({
    heightCm: 170, weightKg: 65, skinTone: "medium",
  });
  const [error, setError] = useState("");
  return <div className="try-on-block">
    <Button variant="outline" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="try-on-section">
      {open ? "Close try on" : "Try on"}
    </Button>
    {open && <section id="try-on-section" className="try-on-section">
      <h2>Virtual try on</h2>
      <p>Adjust the sample measurements for the preview. These values stay on this page.</p>
      <form onSubmit={event => {
        event.preventDefault();
        const h = Number(height), w = Number(weight);
        if (!Number.isFinite(h) || h < 50 || h > 250 || !Number.isFinite(w) || w < 20 || w > 350) {
          setError("Enter a height from 50–250 cm and a weight from 20–350 kg.");
          return;
        }
        setError("");
        setMeasurements({heightCm: h, weightKg: w, skinTone: tone});
      }} noValidate>
        <label>Height (cm)<Input type="number" value={height} onChange={e => setHeight(e.target.value)} /></label>
        <label>Weight (kg)<Input type="number" value={weight} onChange={e => setWeight(e.target.value)} /></label>
        <label>Skin tone<select value={tone} onChange={e => setTone(e.target.value)}>
          {["light","medium","tan","deep"].map(t => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
        </select></label>
        <Button type="submit" size="sm">Update preview</Button>
      </form>
      {error && <p className="detail-error" role="alert">{error}</p>}
      <ViewerBoundary>
        <Suspense fallback={<div className="viewer-loading" role="status"><Skeleton className="h-32 w-full" /><span>Loading preview…</span></div>}>
          <TryOnViewer productId={productId} color={color} {...measurements} />
        </Suspense>
      </ViewerBoundary>
    </section>}
  </div>;
}

