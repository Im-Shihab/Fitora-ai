import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "light" | "dark";
export const useTheme = create<{ theme: Theme; setTheme: (theme: Theme) => void }>()(
  persist((set) => ({ theme: "light", setTheme: (theme) => set({ theme }) }), { name: "fitora-theme" }),
);

