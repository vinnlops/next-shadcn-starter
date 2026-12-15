<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Starter Toolkit

- Use Node.js 24, npm e package-lock.json. Consulte `npm run cli -- --help` e [tooling/README.md](tooling/README.md). Para scripts use `npm run --silent cli -- <comando> --json --non-interactive`.
- Preserve alterações locais. Antecipe mudanças com `--dry-run` ou `--diff`. Não edite adaptadores marcados @generated nem hashes. Uma rota pode passar a manual via `route:eject`. Revise exclusões e reparos antes de autorizar.
- O App Router compõe telas e integra o Next.js. Prefira Screens e regras de negócio em features. Páginas manuais e recursos nativos sem generator são válidos. Mantenha servidor por padrão.
- App pode importar as demais camadas. Core usa core e shared. Features usam core, shared e a própria feature. Entre features, exponha uma interface pública em index.ts ou index.tsx. Shared só usa shared. Nunca importe tooling no runtime. Evite ciclos e misturar módulos server e client em uma interface pública.
- Nas Screens, use PageLayout e PageHeader. Componha com Section, Stack, Row, Center e Grid e use Typography para texto livre. Prefira os componentes e slots de shadcn/ui disponíveis em shared, incluindo títulos, descrições e ações. Preserve elementos semânticos quando necessários.
- Edite a infraestrutura em core só quando necessário. Versione a configuração, o manifesto e o código gerado juntos. Não coloque credenciais em arquivos declarativos ou logs.
- Execute os testes pertinentes e `npm run project:validate` antes da entrega. Documente limites e cenários que precisam de integração manual.
