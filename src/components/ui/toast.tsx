import * as ToastPrimitive from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { X } from "lucide-react";

type ToastMessage = { title: string; description?: string };
const ToastContext = createContext<(message: ToastMessage) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<(ToastMessage & { id: number })[]>([]);
  const notify = useCallback((message: ToastMessage) => {
    setMessages((current) => [...current, { ...message, id: Date.now() + Math.random() }]);
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      <ToastPrimitive.Provider duration={3500}>
        {children}
        {messages.map((message) => (
          <ToastPrimitive.Root key={message.id} defaultOpen onOpenChange={(open) => {
            if (!open) setMessages((current) => current.filter((item) => item.id !== message.id));
          }} className="relative rounded-md border border-line bg-surface p-4 pr-10 text-foreground shadow-lg">
            <ToastPrimitive.Title className="font-bold">{message.title}</ToastPrimitive.Title>
            {message.description && <ToastPrimitive.Description className="mt-1 text-sm text-muted">{message.description}</ToastPrimitive.Description>}
            <ToastPrimitive.Close aria-label="Dismiss notification" className="absolute right-3 top-3"><X size={16} /></ToastPrimitive.Close>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 outline-none" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
export function useToast() { return useContext(ToastContext); }
