import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from "react";
import { Box, Image } from "lucide-react";
import { imageUrl } from "@/features/catalog/catalog-data";
import "./product-viewer.css";

const ModelViewer = lazy(() => import("./model-viewer"));

class ViewerBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function ProductMedia({ modelPath, gallery }: { modelPath: string | null; gallery: ReactNode }) {
  const [mode, setMode] = useState<"images" | "model">("images");
  const [failed, setFailed] = useState(false);
  const src = modelPath && /\.glb$/i.test(modelPath) ? imageUrl(modelPath) : undefined;
  const showImagesAfterFailure = useCallback(() => { setFailed(true); setMode("images"); }, []);
  return <div className="product-media">
    {mode === "model" && src ?
      <ViewerBoundary onFailure={showImagesAfterFailure}>
        <Suspense fallback={<div>{gallery}<p role="status" className="model-notice">Loading 3D viewer…</p></div>}>
          <ModelViewer src={src} onFailure={showImagesAfterFailure} />
        </Suspense>
      </ViewerBoundary> : gallery}
    {failed && <p role="status" className="model-notice">3D is unavailable. Showing product images.</p>}
    {src && <div className="media-switch" aria-label="Product media view">
      <button type="button" aria-pressed={mode === "images"} onClick={() => setMode("images")}><Image size={16} /> Images</button>
      <button type="button" aria-pressed={mode === "model"} onClick={() => { setFailed(false); setMode("model"); }}><Box size={16} /> 3D view</button>
    </div>}
  </div>;
}
