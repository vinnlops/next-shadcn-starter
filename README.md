# Next Shadcn Starter

Starter com Next.js App Router, TypeScript, Tailwind CSS e ESLint. Ambiente de referência: Node.js 24 e npm.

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
