# Starter Toolkit

Use Node.js 24 e npm na raiz do projeto. Os comandos são opcionais. Uma feature ou uma página manual funciona sem registro. O Next.js carrega código de `src` e não importa a CLI, o manifesto ou os templates.

## Hooks de aplicação

Veja o [guia de hooks e CLI](hooks.md) para temas, tokens, toast, sessão, navegação, idiomas e formatação.

## Primeiro fluxo

O starter já vem com `/`, `/exemplos` e `/api/health` gerenciadas. Comece editando `src/features/home/screens/home.screen.tsx`. Para ver os caminhos das três implementações, execute `npm run route:list`.

```sh
npm ci
npm run cli -- --help
npm run gen:page -- --feature products --screen details --route "/(dashboard)/products/[id]" --loading custom --error default --dry-run
```

Confira o plano e repita o último comando sem `--dry-run`. A URL será `/products/42` para o produto 42. Edite `src/features/products/screens/details.screen.tsx`. A Page gerada aguarda `params` e entrega `id` à Screen. Uma execução idêntica preserva as edições.

```sh
npm run route:list
npm run route:check
npm run core:diff
npm run project:validate
```

Para personalizar a Page, passe a administrá-la manualmente. O comando abaixo transfere também os adaptadores locais de layout, template, loading, error e not-found da rota, quando gerenciados. Remove só o cabeçalho, a entrada da configuração e os registros dos adaptadores. A Screen permanece intacta. Repita sem `--diff` para aplicar.

```sh
npm run route:eject -- --route "/(dashboard)/products/[id]" --diff
```

## Compor uma tela

As novas Screens usam `PageLayout` e `PageHeader`. O primeiro fornece o elemento main e o segundo usa `Typography` para o título h1 e a descrição. Evite duplicar esses elementos. Use `Section` para uma seção identificada e `Stack`, `Row`, `Center` ou `Grid` para organizar o conteúdo.

Prefira `Typography` para texto livre e código. Dentro de cartões ou diálogos, escolha os componentes específicos do shadcn, como `CardTitle`, `CardDescription` e `DialogTitle`. Use `Button` para ações e `Link` com `buttonVariants` para navegação. Use os tokens do tema e mantenha elementos HTML semânticos como listas e formulários onde forem necessários.

## Gerar apenas o que for útil

```sh
npm run gen:feature -- --feature orders --resources screen,service,schema
npm run gen:route -- --feature orders --screen orders --route /orders
npm run gen:component -- --feature orders --name order-card
npm run gen:api -- --feature orders --screen list --route /api/orders
npm run gen:page -- --feature guides --screen docs --route "/docs/[[...slug]]" --client --search-params filters
```

- Use nomes em kebab-case para novos recursos. `gen:feature` cria só uma Screen se `--resources` for omitido. As pastas são criadas sob demanda.
- `gen:page` cria a Screen e o adaptador. `gen:route` exige uma Screen existente com exportação default. `gen:api` usa `--screen` para nomear o handler GET. Outros métodos podem ser implementados em rotas manuais.
- Os demais comandos `gen:*` usam `--feature` e `--name`. Consulte `npm run cli -- --help` para a lista e `npm run gen:page -- --help` para opções. `gen:test` fornece um esqueleto Vitest pendente para preencher.
- Screens usam servidor por padrão. Use `--client` para uma Screen interativa. Prefira componentes interativos pequenos dentro de Screens de servidor.
- `--params '{"id":"productId"}'` renomeia a prop da Screen. `--search-params filters` encaminha a query. Os modos `inherit` e `none` omitem a boundary local. `default` usa um componente compartilhado e `custom` cria uma implementação editável na feature.
- Os exemplos com JSON usam aspas de shells POSIX. No Windows, o repasse de aspas por npm depende do shell. Em PowerShell 7.3+ com passagem nativa padrão, use diretamente `node tooling/cli.mts query:configure --value '{"staleTime":60000}' --dry-run`. Outra opção é editar o JSON declarativo e revisar `npm run core:diff`.

## O que pode ser editado

| Propriedade | Exemplos | Regra |
| --- | --- | --- |
| Manual | Layout raiz e páginas criadas à mão | Edite livremente. O toolkit não assume a propriedade. |
| Scaffolded | Screens, hooks, serviços e componentes criados | Edite à vontade. A sincronização não restaura nem sobrescreve esses arquivos. |
| Managed | Adaptadores marcados, registros de composição, schemas gerados e `.env.example` | Use comandos ou a configuração. Para liberar uma rota íntegra use `route:eject`. |

Versione `starter.config.json`, `.starter/manifest.json` e os arquivos gerados juntos. Nunca ajuste hashes à mão. Não coloque segredos na configuração, nem em props de providers ou argumentos da CLI.

- `route:bind` troca a Screen por caminho de origem. `route:configure` altera o mapeamento e os arquivos de segmento. `route:move` e `route:rename` usam `--route` e `--to`. Revise os links e a compatibilidade de props com a Screen existente.
- `route:remove` remove adaptadores, preservando a implementação da feature. Ao remover, mover ou desativar adaptadores, confira `--diff`, inclusive exclusões pendentes de outras rotas. Repita com `--confirm-remove` somente se concordar com todas.
- O toolkit reconhece segmentos simples, grupos, parâmetros dinâmicos, catch-all e optional catch-all. Rotas manuais fora dessa gramática, como slots e interceptações, podem gerar avisos. Valide os casos avançados no Next.js e teste a navegação direta e interna.
- `route:check` compara as rotas declaradas com os adaptadores em disco. `core:check` e `arch:generated` verificam toda a geração. `arch:check` inclui essa verificação, fronteiras de imports e ciclos. Os checks não corrigem automaticamente.
- Para aplicar o estado declarado, use `route:sync` ou `core:sync`. Se um arquivo gerenciado tiver sido alterado fora da CLI, preserve as edições em outra cópia. Revise `npm run core:repair` e só então autorize a substituição com `npm run core:repair -- --confirm-repair`. Arquivos de configuração e ambiente sensíveis têm conteúdo omitido nos patches. Revise-os localmente.
- O plano valida caminhos, hashes e conflitos antes de gravar. A escrita usa lock, arquivos temporários e reversão em caso de erro. Uma interrupção abrupta pode exigir recuperação manual. Antes de limpar `.starter/lock`, confirme que o PID registrado não corresponde a uma operação ativa, confira o diff do Git e rode os checks.

## Infraestrutura

```sh
npm run core:env:add -- --name NEXT_PUBLIC_EXAMPLE --value '{"type":"boolean","default":false}'
npm run core:env:validate
npm run query:configure -- --value '{"staleTime":60000}'
npm run core:provider:add -- --name cart --value '{"source":"src/features/cart/providers/cart.tsx","boundary":"client"}'
npm run style:register -- --source src/shared/styles/overrides.css
```

Os dois últimos exemplos exigem os arquivos de origem. Providers exportam um componente default com children. O registro ordena dependências por `dependsOn`, rejeita ciclos e mantém providers server por fora dos client. Os providers adicionais envolvem o conteúdo abaixo da infraestrutura existente. As props configuradas são públicas para quem lê o repositório.

Use `.env.local` ou as variáveis da hospedagem para valores reais. Apenas nomes `NEXT_PUBLIC_*` são destinados ao navegador. Os contratos aceitam string, url HTTP(S), number inteiro positivo, boolean e enum. Defaults privados textuais e nomes reconhecidos como sensíveis são rejeitados. A validação local carrega o ambiente de desenvolvimento. `project:export` produz um inventário sem defaults e props, inadequado como backup.

## Scripts, CI e manutenção

```sh
npm run --silent cli -- route:check --json --non-interactive
npm run test:tooling
npm run typecheck:tooling
npm run project:validate
```

Use `--dry-run` para o plano ou `--diff` para patches sem gravação. `--json` e `--non-interactive` dispensam prompts. Sucesso usa stdout e código zero. Erros de execução retornam código não zero com diagnóstico em stderr. `--yes` não autoriza remoção ou reparo. A validação completa executa lint, arquitetura com geração, ambiente, testes, tipos do tooling e da aplicação e build. O workflow usa npm ci no Windows e no Linux.

A CLI usa TypeScript executado diretamente pelo Node. `command.mts` centraliza o registro e a execução. Os comandos ficam em `generate-commands.mts`, `core-commands.mts` e `checks.mts`. Para adicionar um recurso simples, declare o destino e template em `generators.mts`, teste em diretório temporário e documente a chamada. O registro de `gen:*` é automático. Use `npm run cli -- gen:recurso` ou adicione um atalho npm se for frequente. Só `files.mts` deve aplicar alterações. Os tipos e schemas ficam em `schema.mts`. A saída esperada do projeto é composta em `sync.mts`.

A CLI não administra autenticação, internacionalização, temas, fontes, HTTP, aliases ou integrações genéricas. Use os recursos nativos e mantenha essas decisões no código da aplicação.

## Terminal interativo

Execute `npm run cli` em um terminal para navegar por categoria. Use as setas e Enter para escolher, digite para filtrar listas longas e marque recursos com Espaço. Ctrl+C cancela antes da gravação.

- `npm run gen:page` pergunta pela feature, Screen, rota, renderização e recursos opcionais.
- `npm run gen:page -- --feature products` aproveita a feature informada.
- `npm run gen:page -- --feature products --screen list --route /products --dry-run` mostra o plano diretamente.
- `npm run route:list` mostra as rotas em tabela. `npm run project:doctor` resume dependências e integridade.
- `npm run --silent cli -- route:list --json --non-interactive` retorna dados para scripts.

No assistente, revise o plano antes de aplicar. Voltar reinicia as perguntas mantendo os argumentos da linha de comando. Exclusões exigem confirmação adicional. Em comandos diretos, use --confirm-remove para autorizar exclusões após revisar o diff. Configurações avançadas pedem JSON. Em CI e fora de um terminal interativo, informe os parâmetros obrigatórios.

## Manutenção

Execute o comando sem parâmetros em um terminal para escolher as opções. Para scripts, comece simulando.

```sh
npm run project:reset -- --mode examples --dry-run
npm run project:reset -- --mode minimal --diff
npm run feature:remove -- --feature products --dry-run
npm run resource:remove -- --source src/features/products/screens/list.screen.tsx --diff
npm run project:clean -- --mode next --dry-run
```

Para aplicar em modo direto, substitua `--diff` ou `--dry-run` por `--confirm-remove`. A opção `--yes` sozinha não autoriza exclusões. Revise o Git antes de confirmar.

| Comando | Escopo |
| --- | --- |
| `project:reset` | `examples` remove a demonstração de /exemplos e o link original. `minimal` também simplifica a home e remove o HomeHero original. Mantém a API de saúde, infraestrutura, configurações locais e demais features. |
| `feature:remove` | Remove os arquivos gerados intactos da feature e as rotas gerenciadas que usam suas telas e handlers. Arquivos manuais ou personalizados bloqueiam a operação. |
| `resource:remove` | Recebe o caminho relativo exato do arquivo gerado. Se estiver em uso por uma rota, remova ou reconfigure a rota primeiro. |
| `project:clean` | `all` limpa .next e tsconfig.tsbuildinfo. Use `next` ou `typescript` para selecionar um deles. |

Pare o servidor e builds antes de limpar. Para incluir node_modules em scripts, informe `--dependencies --confirm-dependencies --confirm-remove` e depois rode `npm ci`. A limpeza é direta e não tem recuperação automática. O lockfile é preservado.

O reset compara a demonstração com as assinaturas distribuídas em `tooling/demo.json`. Exemplos modificados bloqueiam a operação. Uma home personalizada é preservada. Revise nela os links após remover exemplos. Arquivos desconhecidos não são apagados. As verificações de referências usam a configuração e imports resolvidos pelo TypeScript em src. Links de navegação, caminhos calculados em runtime e consumidores externos exigem revisão manual. Execute `npm run project:validate` após remover código.

## Acesso e ambiente

Disponíveis em `gen:page`, `gen:route`, `gen:api` e `route:configure`. O padrão é público em todos os ambientes.

```sh
npm run gen:page -- --feature account --screen login --route /login --access guest
npm run gen:page -- --feature account --screen profile --route /perfil --access authenticated
npm run gen:api -- --feature reports --screen list --route /api/reports --roles admin,manager
npm run route:configure -- --route /exemplos --environment development
npm run route:list
npm run project:doctor
```

- `--access public` libera a rota e substitui eventuais cargos. `guest` exige ausência de sessão. `authenticated` exige usuário identificado.
- `--roles admin,manager` aceita pelo menos um dos cargos, com correspondência exata. Use sem `--access`.
- `--environment development` permite apenas desenvolvimento. `production` permite apenas produção. `all` remove a restrição. O ambiente usa NODE_ENV do Next.js. Uma rota indisponível responde 404 antes da consulta de sessão. O código pode continuar no build. A navegação personalizada deve seguir a mesma condição.
- A configuração aceita, por exemplo, `"access": { "roles": ["admin"] }, "environment": "production"` na rota. Ao editar starter.config.json à mão, revise `npm run route:sync -- --diff` e execute `npm run route:sync`.

### Conectar a autenticação

Implemente `getSession` em `src/core/auth/session.ts` no servidor. Consulte uma sessão validada pelo backend. Retorne `{ id: "42", roles: ["editor"] }` para um usuário autenticado ou `null` para um visitante confirmado. Em falhas de validação ou indisponibilidade, lance um erro. Evite confiar em cargos enviados diretamente pelo navegador.

O adaptador inicial lança um erro nas rotas com sessão até ser configurado. As rotas públicas continuam funcionando. Ajuste `destinations` no mesmo arquivo. Crie a página de login antes de usar o destino padrão /login. Usuários logados em páginas de visitante vão para /. Falta de cargo resulta em página não encontrada por padrão. Configure `denied` para uma página pública de acesso negado, se desejado. Evite ciclos entre os destinos.

APIs GET protegidas respondem 401 sem sessão e 403 quando o acesso é negado. A proteção gerada cobre a Screen e o GET da rota gerenciada. Mantenha metadados, layouts e fallbacks sem dados privados. Valide autorização novamente em Server Actions, acesso aos dados, handlers manuais e backend, inclusive para o recurso específico. Para reutilizar a regra no servidor, chame `await authorize({ roles: ["admin"] }, getSession)` de `src/core/auth/policy.ts` e confira o retorno 200 antes da operação. O diagnóstico local não valida o provedor de autenticação.

## Módulo de sessão

O módulo é opcional. Sem instalação, a proteção por ambiente continua funcionando e você pode conectar a autenticação diretamente em `src/core/auth/session.ts`. Se optar pelo módulo, mantenha a delegação desse arquivo a `source.generated.ts`. Uma implementação manual anterior é preservada e pode precisar de adaptação.

### Primeiro uso

```sh
npm run module:list
npm run module:add
npm run module:info -- --name session
npm run module:configure
```

No assistente, escolha **session**. Use **custom** para integrar um SDK ou outro mecanismo. Implemente `customSession()` no adaptador. A implementação inicial lança um erro até ser configurada. Use **http** para um backend que aceita um cookie de sessão. Habilite **Sessão no cliente** somente se precisar de `useSession()` e da API pública da sessão.

Para instalar diretamente com HTTP, defina `API_URL` em `.env.local` com a origem confiável do backend, por exemplo `http://localhost:4000` para desenvolvimento. Em produção, use HTTPS. Revise o plano e retire `--dry-run` para aplicar.

```sh
npm run module:add -- --name session --adapter http --endpoint /auth/me --cookie session --browser true --dry-run
npm run module:configure -- --name session --stale-time 30000 --focus true
npm run module:configure -- --name session --edit types
```

| Opção | Padrão | Comportamento |
| --- | --- | --- |
| `--adapter` | custom | custom ou http |
| `--endpoint` | /auth/me | Caminho absoluto na origem de API_URL, sem domínio, query ou credenciais |
| `--cookie` | session | Único cookie enviado ao backend |
| `--browser` | false | Gera o hook e GET /api/session |
| `--roles` | true | Interpreta cargos. Quando o cliente está ativo, também os envia ao navegador |
| `--stale-time` | 60000 | Tempo em ms até os dados serem considerados desatualizados |
| `--focus` | true | Reconsulta dados desatualizados ao voltar à aplicação |

O adaptador HTTP lê um cookie disponível no servidor Next.js. Não lê tokens do localStorage nem cookies exclusivos de outro domínio. Ausência do cookie ou resposta 401 significa visitante. Falhas de rede, outros erros HTTP e respostas incompatíveis com o schema geram erro. Não há login, logout ou renovação automática de credenciais.

### Arquivos editáveis

Em `module:configure`, escolha um arquivo para abrir no editor. A CLI tenta VISUAL, EDITOR e VS Code. Sem editor disponível, use o caminho exibido. Em scripts, JSON e simulações, nenhum editor é aberto.

| Opção de edição | Arquivo em src/core/session | Responsabilidade |
| --- | --- | --- |
| types | types.ts | Schema Zod e tipo Session inferido. O exemplo espera id textual, name e roles opcionais |
| adapter | adapter.ts | customSession, mapSession e consulta HTTP |
| roles | roles.ts | Converter o perfil da aplicação em uma lista de cargos |
| public | public-session.ts | Escolher os dados públicos e inferir PublicSession |
| hook | use-session.ts | Personalizar o consumo via TanStack Query |

Os dois últimos arquivos só existem com cliente habilitado. Ao mudar o formato da sessão, ajuste a interpretação dos cargos e a projeção pública. Nunca retorne a sessão privada inteira ao navegador. Omitir dados no componente React não evita que sejam transmitidos. Para usar `authorize` com um formato próprio, passe `getRoles` como terceiro argumento. As rotas gerenciadas já fazem isso.

### Consumo no cliente

```tsx
"use client";

import { useSession } from "@/core/session/use-session";

export function AccountName() {
  const { session, isLoading, isError, isGuest } = useSession();
  if (isLoading) return null;
  if (isError) return <span>Sessão indisponível</span>;
  if (isGuest) return <span>Visitante</span>;
  return <span>{session?.name ?? session?.id}</span>;
}
```

O hook compartilha dados pelo QueryClient existente. Expõe ainda `status`, `isAuthenticated`, `isRefreshing`, `error`, `hasRole` e `refresh`. Depois que seu login, logout ou troca de perfil concluir, chame `await refresh()` e trate eventuais erros. Isso atualiza a consulta e solicita nova renderização dos componentes de servidor. Limpe separadamente os dados de outras consultas específicas do usuário ao trocar de conta. A verificação no cliente serve para apresentação. Continue validando as operações no servidor.

### Remoção

```sh
npm run module:remove -- --name session --dry-run
npm run module:remove -- --name session --confirm-remove
```

A remoção verifica rotas protegidas, referências estáticas e arquivos modificados. Migre dependências e preserve suas personalizações antes de remover. Para retirar somente a parte cliente, use `module:configure -- --name session --browser false` com o mesmo fluxo de revisão e confirmação. Mantenha os arquivos gerados, starter.config.json e o manifesto versionados juntos. Faça mudanças estruturais pela CLI.
