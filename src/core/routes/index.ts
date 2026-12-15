import { routes, routeList } from "./routes.generated";
export { routes, routeList };
export type RouteName = keyof typeof routes;
export type Args<K extends RouteName> = Parameters<(typeof routes)[K]>;
export function hasRoute(name: string): name is RouteName {
  return Object.hasOwn(routes, name);
}
export function getRoute(name: RouteName) {
  return routeList.find((r: { name: string }) => r.name === name);
}
export function getPath<K extends RouteName>(name: K, ...args: Args<K>) {
  if (!hasRoute(name)) throw Error("Rota desconhecida");
  return (routes[name] as (...values: Args<K>) => string)(...args);
}
