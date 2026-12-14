import { createStore } from "zustand/vanilla";

export function createCounterStore(initialCount: number) {
  return createStore<{
    count: number;
    increment: () => void;
    reset: () => void;
  }>()((set) => ({
    count: initialCount,
    increment: () => set((state) => ({ count: state.count + 1 })),
    reset: () => set({ count: initialCount }),
  }));
}
