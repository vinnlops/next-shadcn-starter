# Starter Toolkit

Use Node.js 24 e npm na raiz do projeto. Os comandos são opcionais. Uma feature ou uma página manual funciona sem registro. O Next.js carrega código de `src` e não importa a CLI, o manifesto ou os templates.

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
