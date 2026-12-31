import { create } from "zustand";

export type PreviewMessage = {
  id: string;
  sender: "customer" | "staff";
  body: string;
  createdAt: number;
  read: boolean;
};
type MessagePreviewState = {
  messages: PreviewMessage[];
  send: (sender: PreviewMessage["sender"], body: string) => boolean;
  markRead: (reader: PreviewMessage["sender"]) => void;
};

// In-memory UI preview only. No customer data is fetched or transmitted.
export const useMessagePreview = create<MessagePreviewState>((set) => ({
  messages: [],
  send: (sender, body) => {
    const text = body.trim();
    if (!text || text.length > 5000) return false;
    set(state => ({ messages: [...state.messages, {
      id: crypto.randomUUID(), sender, body: text, createdAt: Date.now(), read: false,
    }] }));
    return true;
  },
  markRead: (reader) => set(state => {
    const sender = reader === "customer" ? "staff" : "customer";
    if (!state.messages.some(message => message.sender === sender && !message.read)) return state;
    return { messages: state.messages.map(message =>
      message.sender === sender && !message.read ? { ...message, read: true } : message) };
  }),
}));

export function unreadCount(messages: PreviewMessage[], reader: PreviewMessage["sender"]) {
  return messages.filter(message => message.sender !== reader && !message.read).length;
}
