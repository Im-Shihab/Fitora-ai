import { create } from "zustand";
import { persist } from "zustand/middleware";

type ViewedStyle = { productId: string; color?: string; viewedAt: number };
export const useDiscovery = create<{
  views: ViewedStyle[];
  recordView: (productId: string, color?: string) => void;
  clearViews: () => void;
}>()(persist(set => ({
  views: [],
  recordView: (productId, color) => set(state => ({
    views: [{ productId, color, viewedAt: Date.now() }, ...state.views.filter(v => v.productId !== productId)].slice(0, 50),
  })),
  clearViews: () => set({ views: [] }),
}), { name: "fitora-discovery-v1" }));
