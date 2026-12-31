import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { imageUrl } from "@/features/catalog/catalog-data";
import { adminMediaAssets } from "@/features/cms/cms-data";

export function MediaPickerButton({ onSelect }: { onSelect: (storagePath: string) => void }) {
  const [open, setOpen] = useState(false);
  const assets = useQuery({
    queryKey: ["admin", "media-assets"],
    queryFn: ({ signal }) => adminMediaAssets(signal),
    enabled: open,
  });

  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild>
      <Button type="button" size="sm" variant="outline"><ImageIcon size={14} /> Media library</Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[80vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-line bg-surface p-6 text-foreground shadow-xl">
        <Dialog.Title className="pr-8 text-xl font-bold">Choose from media library</Dialog.Title>
        <Dialog.Description className="mt-1 text-sm text-muted">Select an uploaded image to use its storage path.</Dialog.Description>
        <div className="mt-4">
          {assets.isPending ? <p className="text-sm text-muted">Loading media…</p> :
           assets.isError ? <p className="text-sm text-danger">Could not load media library.</p> :
           !assets.data?.length ? <p className="text-sm text-muted">No uploaded assets yet. Upload images in Website CMS → Media library.</p> : (
            <div className="admin-media-grid">
              {assets.data.map(asset => (
                <button
                  key={asset.id}
                  type="button"
                  className="admin-media-card text-left hover:border-brand"
                  onClick={() => { onSelect(asset.storage_path); setOpen(false); }}
                >
                  <img src={imageUrl(asset.storage_path)} alt={asset.alt_text || asset.file_name} loading="lazy" />
                  <small>{asset.file_name}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <Dialog.Close aria-label="Close dialog" className="absolute right-4 top-4 rounded-sm p-1 text-muted"><X size={20} /></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
