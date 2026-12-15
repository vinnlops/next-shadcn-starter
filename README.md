# Next Shadcn Starter

Starter com Next.js App Router, TypeScript, Tailwind CSS e ESLint. O ambiente de referência usa Node.js 24 e npm.

```sh
npm ci
npm run dev
```

O servidor de desenvolvimento abre em [localhost:3000](http://localhost:3000).

| Comando | Finalidade |
| --- | --- |
| `npm run lint` | Verifica o código com ESLint. |
| `npm run typecheck` | Gera os tipos de rotas e verifica o TypeScript. |
| `npm run build` | Gera o build de produção. |
| `npm start` | Serve o build de produção. |

As rotas ficam em `src/app`. Mantenha layouts e páginas no servidor por padrão. Use Client Components quando houver interação, contexto React ou APIs do navegador.

## Iniciar um projeto

Use `npm run cli` para escolher uma operação. Para começar com uma home mínima, revise `npm run project:reset -- --mode minimal --dry-run` e execute `npm run project:reset` escolhendo `minimal`. Faça isso antes de personalizar a demonstração.

O [guia de manutenção e acesso](tooling/README.md#manutenção) explica como remover recursos, limpar caches e configurar o acesso por sessão, cargo ou ambiente. Rotas públicas dispensam autenticação. Antes de restringir uma rota por usuário, integre [getSession](src/core/auth/session.ts) ao backend.

## Hooks e automações

Consulte o [guia de hooks e CLI](tooling/hooks.md). Abra `/exemplos` em desenvolvimento para testar aparência, tokens, navegação, formatação e toast. Os módulos de sessão e idiomas vêm desinstalados.

```sh
npm run cli
npm run route:list
npm run theme:manage
npm run token:manage
npm run module:list
```

## Módulo opcional de sessão

O starter vem sem o módulo instalado. Use `npm run module:list` para consultar o estado e `npm run module:add` para escolher a origem da sessão. O [guia de sessão](tooling/README.md#módulo-de-sessão) explica como conectar o backend, editar a tipagem e atualizar a interface com `useSession()`.

## Comece pela página inicial

As três rotas abaixo já estão registradas. Edite os arquivos das features e deixe os adaptadores marcados com `@generated` em `src/app` sob gestão do Toolkit.

| URL | Arquivo de edição livre |
| --- | --- |
| `/` | [HomeScreen](src/features/home/screens/home.screen.tsx) |
| `/exemplos` (somente em desenvolvimento) | [ExamplesScreen](src/features/examples/screens/examples.screen.tsx) e [metadados](src/features/examples/metadata/examples.metadata.ts) |
| `/api/health` | [Handler GET](src/features/health/server/health.handler.ts) |

1. Personalize o título em `.env.local` com `NEXT_PUBLIC_APP_NAME="Meu projeto"`. Reinicie o servidor após alterar o ambiente.
2. Substitua as instruções de boas-vindas em `HomeScreen` pela sua interface. O título e a descrição ficam em [HomeHero](src/features/home/components/HomeHero/index.tsx).
3. Use um segundo terminal na raiz do projeto para simular uma nova página. Retire `--dry-run` para criá-la.

```sh
npm run gen:page -- --feature about --screen about --route /sobre --dry-run
npm run route:list
```

A rota `/exemplos` é opcional. Antes de retirá-la, remova o link na Home e revise `npm run route:remove -- --route /exemplos --diff`. Para aplicar, troque `--diff` por `--confirm-remove`. Os arquivos da feature ficam preservados. O exemplo de TanStack Query usa `/api/health`.

## Organização

- `src/app` define as rotas, os layouts, os metadados e os Route Handlers. A página de exemplos fica em `/exemplos`.
- `src/features` reúne componentes e estado de cada funcionalidade. `src/core` reúne configuração e providers.
- `src/shared/components` contém `PageHeader`, `Layout` e `Typography`. O kit Base UI fica em `src/shared/shadcn/components/ui`.
- `src/app/globals.css` contém os tokens do tema. O seletor usa `next-themes` para persistir a preferência e acompanhar o tema do sistema.

## Variáveis de ambiente

Use `.env.example` como referência para criar `.env.local`. As variáveis `NEXT_PUBLIC_*` são validadas com Zod e incorporadas ao build. Para uma integração que só roda no servidor, valide a configuração com `getServerEnv()` no módulo `@/core/config/server-env`.

## Dados e estado

Busque dados no Server Component quando só a renderização no servidor precisar deles. Use TanStack Query para dados que a interface precisa atualizar no navegador. O cliente de consulta é reutilizado no navegador, e cada chamada no servidor cria uma instância isolada. O exemplo consulta `GET /api/health` com cancelamento via `AbortSignal`.

A store Zustand do contador pertence à instância do componente. Para compartilhar uma store entre Client Components de uma rota, crie a instância no provider daquela rota e distribua-a por contexto.

## shadcn/ui e Animate UI

O preset `base-nova` mantém as primitivas interativas do Base UI atrás de fronteiras `"use client"`. Os comandos abaixo conferem a configuração do registry e mostram o que uma migração alteraria.

```sh
npm exec -- shadcn info
npx @animate-ui/cli@latest animate all --dry-run
```

Os 773 ícones, nove fundos, quatro botões e o `PageTransition` para Next.js estão em `@/shared/shadcn/components/animate-ui`. Importe efeitos, textos e números de `@animate-ui/react/primitives/...`. O provider segue a preferência do sistema por movimento reduzido.

A navegação usa `next/link` e a variante oficial de `PageTransition` para App Router. Links de retorno podem usar `transitionTypes={["nav-back"]}`. Em navegadores sem suporte a View Transitions, os links continuam funcionando normalmente.

- [App Router e Server Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [shadcn/ui para Next.js](https://ui.shadcn.com/docs/installation/next)
- [TanStack Query no App Router](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr)
- [Zustand no Next.js](https://zustand.docs.pmnd.rs/learn/guides/nextjs)
- [Animate UI para Next.js](https://animate-ui.com/docs/primitives/animate-ui/page-transition)

## Automação do starter

Use Node 24 e npm. A CLI é opcional. Para começar, simule uma página e confira o plano. Remova `--dry-run` para gerar. Edite a Screen em `src/features` e mantenha os adaptadores gerenciados intactos.

```sh
npm run cli -- --help
npm run gen:page -- --feature products --screen list --route /products --dry-run
npm run arch:check
npm run project:validate
```

Consulte o [guia do toolkit](tooling/README.md) para gerar recursos, liberar uma rota com `route:eject`, registrar providers e investigar divergências.

## Notificações

O provider client `toast` já está registrado em `starter.config.json`. Teste em `/exemplos` com **Testar toast**. Use o gerenciador em eventos de Client Components, por exemplo após salvar um formulário.

```tsx
import { toast } from "@/shared/shadcn/components/ui/toast";

toast.add({ type: "success", title: "Alterações salvas" });
```

Os ícones disponíveis são `success`, `info`, `warning`, `error` e `loading`. Para acrescentar detalhes, informe `description`. Não monte outro Toaster na página.
