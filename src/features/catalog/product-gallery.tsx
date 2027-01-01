import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type TouchEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from "lucide-react";
import { imageUrl } from "./catalog-data";
import { ProductIllustration } from "./catalog-components";

export type GalleryImage = {
  storage_path: string;
  alt_text: string | null;
  sort_order: number;
};

/**
 * Returns unique images sorted by sort_order. Never duplicates a single image
 * to artificially pad the gallery.
 */
export function normalizeGalleryImages(images: GalleryImage[]): GalleryImage[] {
  const seen = new Set<string>();
  return [...images]
    .sort((a, b) => a.sort_order - b.sort_order)
    .filter(item => {
      const key = item.storage_path?.trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Computes the next active index cleanly wrapping around at both ends.
 */
export function stepGalleryIndex(current: number, total: number, delta: number): number {
  if (total <= 1) return 0;
  return (current + delta % total + total) % total;
}

export function ProductGallery({
  images: rawImages,
  productName,
  categorySlug,
}: {
  images: GalleryImage[];
  productName: string;
  categorySlug?: string;
}) {
  const images = useMemo(() => normalizeGalleryImages(rawImages), [rawImages]);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hoverZoom, setHoverZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState("50% 35%");
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const swipeMoved = useRef(false);

  const safeIndex = images.length ? Math.min(index, images.length - 1) : 0;
  const active = images[safeIndex];
  const src = active ? imageUrl(active.storage_path) : undefined;
  const showImage = !!src && !!active && !failed.includes(active.storage_path);
  const hasMultiple = images.length > 1;

  const go = useCallback((delta: number) => {
    setIndex(current => stepGalleryIndex(current, images.length, delta));
    setLightboxZoomed(false);
  }, [images.length]);

  const select = useCallback((nextIndex: number) => {
    setIndex(Math.max(0, Math.min(nextIndex, images.length - 1)));
    setLightboxZoomed(false);
  }, [images.length]);

  // Reset lightbox zoom when closed or switching images.
  useEffect(() => {
    if (!lightboxOpen) setLightboxZoomed(false);
  }, [lightboxOpen]);

  // Keyboard navigation while lightbox is open.
  useEffect(() => {
    if (!lightboxOpen) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "ArrowLeft" && hasMultiple) {
        event.preventDefault();
        go(-1);
      } else if (event.key === "ArrowRight" && hasMultiple) {
        event.preventDefault();
        go(1);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setLightboxZoomed(true);
      } else if (event.key === "-") {
        event.preventDefault();
        setLightboxZoomed(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, hasMultiple, go]);

  function markFailed(storagePath: string) {
    setFailed(current => (current.includes(storagePath) ? current : [...current, storagePath]));
  }

  function handleMouseMove(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  function handleTouchStart(event: TouchEvent) {
    if (event.touches.length !== 1) return;
    touchStartX.current = event.touches[0].clientX;
    touchStartY.current = event.touches[0].clientY;
    swipeMoved.current = false;
  }

  function handleTouchEnd(event: TouchEvent) {
    if (touchStartX.current === null || touchStartY.current === null || !hasMultiple) return;
    const dx = event.changedTouches[0].clientX - touchStartX.current;
    const dy = event.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      swipeMoved.current = true;
      go(dx < 0 ? 1 : -1);
    }
  }

  function handleStageKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!hasMultiple) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    }
  }

  function openLightbox() {
    if (swipeMoved.current) {
      swipeMoved.current = false;
      return;
    }
    if (showImage) setLightboxOpen(true);
  }

  const altText = active?.alt_text?.trim() || productName;

  return (
    <div className={`detail-gallery${hasMultiple ? " detail-gallery-multi" : ""}`} aria-label="Product gallery">
      {hasMultiple && (
        <div className="gallery-thumbs gallery-thumbs-desktop" role="group" aria-label="Product image thumbnails">
          {images.map((item, i) => {
            const thumbSrc = imageUrl(item.storage_path);
            const broken = failed.includes(item.storage_path) || !thumbSrc;
            return (
              <button
                key={item.storage_path}
                type="button"
                aria-label={`Show image ${i + 1} of ${images.length}${item.alt_text ? `: ${item.alt_text}` : ""}`}
                aria-pressed={i === safeIndex}
                onClick={() => select(i)}
              >
                {broken ? <span>{i + 1}</span> : (
                  <img src={thumbSrc} alt="" loading="lazy" decoding="async" onError={() => markFailed(item.storage_path)} />
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="gallery-stage-wrap">
        <div
          className="gallery-main"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {showImage ? (
            <button
              type="button"
              className={`gallery-stage-button${hoverZoom ? " is-zooming" : ""}`}
              aria-label={`Open fullscreen view for ${altText}${hasMultiple ? ` (image ${safeIndex + 1} of ${images.length})` : ""}`}
              onClick={openLightbox}
              onKeyDown={handleStageKeyDown}
              onMouseEnter={() => setHoverZoom(true)}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverZoom(false)}
            >
              <img
                key={active.storage_path}
                src={src}
                alt={altText}
                className="gallery-main-image"
                style={{ transformOrigin: zoomOrigin }}
                onError={() => markFailed(active.storage_path)}
              />
            </button>
          ) : (
            <div className="gallery-fallback">
              <ProductIllustration category={categorySlug} />
              <span>Image unavailable</span>
            </div>
          )}

          {showImage && (
            <span className="gallery-zoom-hint" aria-hidden="true">
              <Expand size={14} />
              <span>{hoverZoom ? "Click to expand" : "Zoom"}</span>
            </span>
          )}

          {hasMultiple && (
            <span className="gallery-counter" aria-live="polite">
              {safeIndex + 1} / {images.length}
            </span>
          )}

          {hasMultiple && (
            <div className="gallery-controls">
              <button type="button" aria-label="Previous image" onClick={() => go(-1)}>
                <ChevronLeft size={19} />
              </button>
              <button type="button" aria-label="Next image" onClick={() => go(1)}>
                <ChevronRight size={19} />
              </button>
            </div>
          )}
        </div>

        {hasMultiple && (
          <>
            <div className="gallery-dots" role="group" aria-label="Select product image">
              {images.map((item, i) => (
                <button
                  key={item.storage_path}
                  type="button"
                  aria-label={`Image ${i + 1} of ${images.length}`}
                  aria-pressed={i === safeIndex}
                  onClick={() => select(i)}
                />
              ))}
            </div>
            <div className="gallery-thumbs gallery-thumbs-mobile" role="group" aria-label="Product image thumbnails">
              {images.map((item, i) => {
                const thumbSrc = imageUrl(item.storage_path);
                const broken = failed.includes(item.storage_path) || !thumbSrc;
                return (
                  <button
                    key={item.storage_path}
                    type="button"
                    aria-label={`Show image ${i + 1} of ${images.length}`}
                    aria-pressed={i === safeIndex}
                    onClick={() => select(i)}
                  >
                    {broken ? <span>{i + 1}</span> : (
                      <img src={thumbSrc} alt="" loading="lazy" decoding="async" onError={() => markFailed(item.storage_path)} />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="gallery-lightbox-overlay" />
          <Dialog.Content
            className="gallery-lightbox"
            aria-describedby={active?.alt_text ? "gallery-lightbox-caption" : undefined}
          >
            <div className="gallery-lightbox-header">
              <div className="gallery-lightbox-title">
                <Dialog.Title>{productName}</Dialog.Title>
                {hasMultiple && <span className="gallery-lightbox-count">{safeIndex + 1} / {images.length}</span>}
              </div>
              <div className="gallery-lightbox-actions">
                <button
                  type="button"
                  aria-label={lightboxZoomed ? "Zoom out" : "Zoom in"}
                  aria-pressed={lightboxZoomed}
                  onClick={() => setLightboxZoomed(z => !z)}
                >
                  {lightboxZoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
                  <span>{lightboxZoomed ? "Reset" : "Zoom"}</span>
                </button>
                <Dialog.Close className="gallery-lightbox-close" aria-label="Close image viewer">
                  <X size={20} />
                </Dialog.Close>
              </div>
            </div>

            <div
              className={`gallery-lightbox-stage${lightboxZoomed ? " is-zoomed" : ""}`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {hasMultiple && (
                <button type="button" className="gallery-lightbox-nav prev" aria-label="Previous image" onClick={() => go(-1)}>
                  <ChevronLeft size={24} />
                </button>
              )}

              {showImage && (
                <div className="gallery-lightbox-frame">
                  <img
                    key={`lb-${active.storage_path}`}
                    src={src}
                    alt={altText}
                    className={lightboxZoomed ? "zoomed" : undefined}
                    onClick={() => setLightboxZoomed(z => !z)}
                  />
                </div>
              )}

              {hasMultiple && (
                <button type="button" className="gallery-lightbox-nav next" aria-label="Next image" onClick={() => go(1)}>
                  <ChevronRight size={24} />
                </button>
              )}
            </div>

            <div className="gallery-lightbox-footer">
              <p id="gallery-lightbox-caption">
                {active?.alt_text?.trim() ? active.alt_text : "Click image to zoom · Press Esc to close"}
              </p>
              {hasMultiple && (
                <div className="gallery-lightbox-thumbs" role="group" aria-label="Lightbox thumbnails">
                  {images.map((item, i) => {
                    const thumbSrc = imageUrl(item.storage_path);
                    return (
                      <button
                        key={`lt-${item.storage_path}`}
                        type="button"
                        aria-label={`View image ${i + 1}`}
                        aria-pressed={i === safeIndex}
                        onClick={() => select(i)}
                      >
                        {thumbSrc ? <img src={thumbSrc} alt="" /> : <span>{i + 1}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
