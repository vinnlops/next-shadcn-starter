"use client";
import { toast as manager } from "@/shared/shadcn/components/ui/toast";
type Options = Parameters<typeof manager.add>[0];
const notify =
  (type: string) =>
  (title: Options["title"], options: Omit<Options, "type" | "title"> = {}) =>
    manager.add({ ...(type === "loading" ? { timeout: 0 } : {}), ...options, title, type });
export const toast = {
  show: manager.add,
  success: notify("success"),
  error: notify("error"),
  info: notify("info"),
  warning: notify("warning"),
  loading: notify("loading"),
  promise: manager.promise,
  update: manager.update,
  dismiss: (id: string) => manager.close(id),
  dismissAll: () => manager.close(),
};
