/** @generated Managed by Starter Toolkit. Do not edit manually. */
import { build, type Query } from "./build";
export const routeList = [
  {
    name: "home",
    path: "/",
    kind: "page",
    access: "public",
    environment: "all",
  },
  {
    name: "exemplos",
    path: "/exemplos",
    kind: "page",
    access: "public",
    environment: "development",
  },
  {
    name: "apiHealth",
    path: "/api/health",
    kind: "api",
    access: "public",
    environment: "all",
  },
] as const;
export const routes = {
  home: (args: { query?: Query } = {}) => build("/", args, args.query),
  exemplos: (args: { query?: Query } = {}) =>
    build("/exemplos", args, args.query),
  apiHealth: (args: { query?: Query } = {}) =>
    build("/api/health", args, args.query),
};
