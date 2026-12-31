export type TryOnViewerProps = {
  productId: string;
  heightCm: number;
  weightKg: number;
  skinTone: string;
  color: string;
};

// Integration placeholder. The teammate's viewer can replace this component.
export function TryOnViewer(_props: TryOnViewerProps) {
  return <div className="viewer-unavailable" role="status">
    <strong>Preview unavailable</strong>
    <p>The 3D viewer is being prepared. You can continue shopping in the meantime.</p>
  </div>;
}

