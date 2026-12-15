"use client";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { matches, withQuery, type Query } from "./build";
import { routes, routeList, getPath, getRoute, hasRoute, type RouteName, type Args } from "./index";
type Item = {
  name: RouteName;
  path: string;
  kind: string;
  environment: string;
  access: string | { readonly roles: readonly string[] };
};
type Viewer = { isAuthenticated: boolean; roles?: readonly string[]; isGuest?: boolean };
function visible(r: Item, viewer?: Viewer) {
  if (r.environment !== "all" && r.environment !== process.env.NODE_ENV) return false;
  if (r.access === "public") return true;
  if (!viewer) return false;
  if (r.access === "guest") return viewer.isGuest ?? !viewer.isAuthenticated;
  if (!viewer.isAuthenticated) return false;
  return typeof r.access === "string" || r.access.roles.some((role) => viewer.roles?.includes(role));
}
export function useRoutes(viewer?: Viewer) {
  const router = useRouter(),
    pathname = usePathname(),
    params = useParams(),
    query = useSearchParams();
  const list: readonly Item[] = routeList;
  const currentRoute = list
    .filter((r) => matches(r.path, pathname))
    .sort((a, b) => a.path.split("[").length - b.path.split("[").length)[0];
  const setQuery = (values: Query) =>
    router.replace(withQuery(pathname, values, query.toString()) + window.location.hash, { scroll: false });
  return {
    routes,
    availableRoutes: list.filter((r) => visible(r, viewer)),
    currentRoute,
    pathname,
    params,
    query,
    getPath,
    getRoute,
    hasRoute,
    isActive: (name: RouteName) => currentRoute?.name === name,
    navigate: <K extends RouteName>(name: K, ...args: Args<K>) => router.push(getPath(name, ...args)),
    replace: <K extends RouteName>(name: K, ...args: Args<K>) => router.replace(getPath(name, ...args)),
    prefetch: <K extends RouteName>(name: K, ...args: Args<K>) => router.prefetch(getPath(name, ...args)),
    back: () => router.back(),
    forward: () => router.forward(),
    refresh: () => router.refresh(),
    getParam: (key: string) => params[key],
    getQuery: (key: string) => query.get(key),
    setQuery,
    removeQuery: (key: string) => setQuery({ [key]: null }),
    clearQuery: () => router.replace(pathname + window.location.hash, { scroll: false }),
  };
}
