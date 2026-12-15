import type { Output, SessionSettings } from "./schema.mts";

export const sessionRoot = "src/core/session/";
export const clientRoute = "src/app/api/session/route.ts";
export const editableFiles = {
  types: "types.ts",
  adapter: "adapter.ts",
  roles: "roles.ts",
  public: "public-session.ts",
  hook: "use-session.ts",
};
const templates = {
  types: `import {z} from "zod";
// Ajuste o schema ao contrato real. Campos não declarados são descartados.
export const sessionSchema=z.object({
 id:z.string().min(1),name:z.string().optional(),roles:z.array(z.string()).optional()
});
export type Session=z.infer<typeof sessionSchema>;`,
  adapter: `import "server-only";
 import { cookies } from "next/headers";
 import {getServerEnv} from "@/core/config/server-env";
 import {settings} from "./config.generated";
 import {sessionSchema,type Session} from "./types";
 import {rolesFor} from "./roles";

 export function getRoles(session:Session):string[]{
  return settings.roles?rolesFor(session):[];
 }

 // Conecte seu SDK aqui. Retorne null apenas para visitantes confirmados.
 export async function customSession():Promise<Session|null>{
  throw Error("Implemente customSession em src/core/session/adapter.ts.");
 }

 export function mapSession(data:unknown):Session{
  return sessionSchema.parse(data);
 }

 export async function resolveSession():Promise<Session|null>{
  if(settings.adapter==="custom")return customSession();
  const {apiUrl,apiTimeoutMs}=getServerEnv();
  if(!apiUrl)throw Error("Defina API_URL para consultar a sessão.");
  const url=new URL(settings.endpoint,apiUrl);
  if(url.origin!==new URL(apiUrl).origin||url.username||url.password)throw Error("Origem da sessão inválida.");
  const cookie=(await cookies()).get(settings.cookie);
  if(!cookie)return null;
  const res=await fetch(url,{headers:{Cookie:settings.cookie+"="+encodeURIComponent(cookie.value)},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(apiTimeoutMs)});
  if(res.status===401)return null;
  if(!res.ok)throw Error("Falha na consulta de sessão.");
  return mapSession(await res.json());
 }`,
  roles: `import type {Session} from "./types";
 export function rolesFor(session:Session):string[]{return session.roles??[];}`,
  public: `import type {Session} from "./types";
 // Liste apenas dados que podem ser enviados ao navegador.
 export function getPublicSession(session:Session){return {id:session.id,name:session.name};}
 export type PublicSession=ReturnType<typeof getPublicSession>;`,
  hook: `"use client";
 import {useQuery} from "@tanstack/react-query";
 import {useRouter} from "next/navigation";
 import type {PublicSession} from "./public-session";
 import {queryOptions} from "./query.generated";

 async function load({signal}:{signal:AbortSignal}):Promise<{session:PublicSession;roles:string[]}|null>{
  const res=await fetch("/api/session",{cache:"no-store",redirect:"error",signal});
  if(!res.ok)throw Error("Não foi possível consultar a sessão.");
  return res.json();
 }
 export function useSession(){
  const router=useRouter();
  const query=useQuery({queryKey:["starter","session"],queryFn:load,...queryOptions,retry:false});
  const data=query.isSuccess?query.data:null;
  const status=query.isError?"error":query.isPending?"loading":data?"authenticated":"unauthenticated";
  return {session:data?.session??null,status,isGuest:status==="unauthenticated",isAuthenticated:status==="authenticated",isLoading:query.isPending,isRefreshing:query.isFetching,error:query.error,isError:query.isError,
   roles:data?.roles??[],
   hasAnyRole:(roles:readonly string[])=>roles.some(role=>data?.roles.includes(role)),
   hasAllRoles:(roles:readonly string[])=>!!data&&roles.every(role=>data.roles.includes(role)),
   hasRole:(role:string)=>data?.roles.includes(role)??false,
   async refresh(){const result=await query.refetch();router.refresh();if(result.error)throw result.error;return result.data?.session??null;}
  };
 }`,
};
export function sessionOutputs(settings?: SessionSettings): Output[] {
  if (!settings) return [];
  const files: Output[] = [];
  function add(path: string, content: string, ownership: Output["ownership"] = "managed") {
    files.push({ path, content, ownership, generator: "session", resources: ["session"] });
  }
  for (const key of Object.keys(templates) as (keyof typeof templates)[]) {
    if (!settings.client && (key === "public" || key === "hook")) continue;
    add(sessionRoot + editableFiles[key], templates[key], "scaffolded");
  }
  const { adapter, endpoint, cookie, roles, staleTime, refetchOnWindowFocus } = settings;
  add(
    sessionRoot + "config.generated.ts",
    'import "server-only"; export const settings = ' +
      JSON.stringify({ adapter, endpoint, cookie, roles }) +
      ";",
  );
  if (settings.client) {
    add(
      sessionRoot + "query.generated.ts",
      "export const queryOptions = " + JSON.stringify({ staleTime, refetchOnWindowFocus }) + ";",
    );
    add(
      clientRoute,
      `import {connection} from "next/server";
 import {getSession,getRoles} from "@/core/auth/session";
 import {getPublicSession} from "@/core/session/public-session";
 export async function GET(){
 await connection();
 const session=await getSession();
 return Response.json(session===null?null:{session:getPublicSession(session),roles:getRoles(session)},{headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});
 }`,
    );
  }
  return files;
}
