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
