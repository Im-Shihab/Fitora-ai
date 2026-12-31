import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function NavigationDrawer({ trigger, title, children }: {
  trigger: ReactNode; title: string; children: ReactNode;
}) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="drawer-overlay" />
      <Dialog.Content className="navigation-drawer" aria-describedby={undefined}>
        <div className="drawer-heading">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="shell-icon" aria-label="Close menu"><X size={20} /></Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

