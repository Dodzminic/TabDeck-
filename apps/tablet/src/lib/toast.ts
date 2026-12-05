import { create } from 'zustand';
type Toast = { id: number; text: string; icon?: string };
export const useToasts = create<{ items: Toast[] }>(() => ({ items: [] }));
let n = 0;
export function toast(text: string, icon?: string) {
  const id = ++n;
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, text, icon }] }));
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), 2600);
}
