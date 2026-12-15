# Hooks e CLI

Use Node 24 e npm. Os comandos sem argumentos abrem listas quando há opções a escolher. Em scripts, use os parâmetros e `--json --non-interactive`. Simule mudanças com `--dry-run` ou `--diff`. Remoções diretas exigem `--confirm-remove`. Depois, rode `npm run project:validate`.

Em um componente cliente, importe só os hooks necessários.

```tsx
"use client";

import { useFormat, useRoutes, useTheme, useToast, useTokens } from "@/core/hooks";
```

Os hooks opcionais têm entradas independentes. Instale os módulos antes de importá-los. Para remover um módulo, migre os consumidores e preserve suas edições. A CLI bloqueia remoções quando encontra imports estáticos externos ou arquivos personalizados. Imports calculados e consumidores externos exigem revisão manual.

## Toast

```tsx
const { success, promise, dismiss } = useToast();
const id = success("Salvo", { description: "Alterações aplicadas", timeout: 4000 });
dismiss(id);
await promise(save(), { loading: "Salvando", success: "Pronto", error: "Falhou" });
```

- `toasts` lista as notificações do provider atual. Use dentro do provider de toast registrado no starter.
- `success`, `error`, `warning`, `info` e `loading` recebem título e opções. Retornam o id.
- `show(options)` mantém as opções do gerenciador Base UI. `update(id, { type: "success", title: "Pronto", timeout: 3000 })` substitui propriedades. Defina um timeout ao concluir um loading manual.
- `promise(promise, mensagens)` acompanha a operação. Trate rejeições na aplicação. `dismiss(id)` e `dismissAll()` fecham notificações.

Fora do React no navegador, use `import { toast } from "@/shared/lib/toast"` e os mesmos métodos. A API original do shadcn segue disponível.

## Rotas e navegação

```sh
npm run gen:page -- --feature products --screen details --route "/(shop)/products/[id]" --route-name productDetails
npm run route:list
npm run route:configure -- --route "/(shop)/products/[id]" --route-name productDetails
```

O identificador é único. Se omitido, a CLI o infere. O nome permanece ao mover ou renomear o caminho. As funções cobrem rotas gerenciadas. Rotas manuais e a API interna de sessão continuam independentes. Após editar starter.config.json, revise `npm run route:sync -- --diff` e execute `npm run route:sync`.

```ts
import { routes, getPath } from "@/core/routes";

routes.home();
routes.apiHealth();
routes.productDetails({ id: "a/b", query: { tag: ["azul", "novo"] } });
// /products/a%2Fb?tag=azul&tag=novo
getPath("productDetails", { id: 123 });
```

Parâmetros simples recebem texto ou número. Para `[...slug]`, use um array não vazio. Para `[[...slug]]`, o array pode ser omitido. Se um segmento tiver o nome query, use `$query` para a busca. Os grupos físicos não aparecem na URL. A construção de URLs funciona em código de servidor e cliente.

```tsx
const { navigate, isActive, setQuery, getQuery } = useRoutes();
navigate("productDetails", { id: 12 });
setQuery({ page: 2, search: "monitor" });
```

| Membro | Uso |
| --- | --- |
| routes, getPath, getRoute, hasRoute | Construir URLs, consultar metadados e verificar o registro |
| currentRoute, pathname, params, query | Dados da navegação atual. currentRoute pode estar ausente |
| isActive(name), getParam(key), getQuery(key) | Testar a rota e ler parâmetros ou a primeira ocorrência de uma busca |
| navigate, replace, prefetch | Recebem nome e argumentos tipados. Respeite a distinção entre página e API |
| back, forward, refresh | Histórico e recarregamento dos componentes de servidor |
| setQuery, removeQuery, clearQuery | Mesclar, retirar uma chave ou limpar a busca sem criar entrada no histórico |
| availableRoutes | Filtra pelo ambiente e pelo usuário informado. Sem usuário, exibe só as públicas. Filtre kind por page ao compor um menu |

Com sessão instalada e cliente habilitado, use `const session = useSession()` e `useRoutes(session)`. Filtrar o menu não autoriza acesso aos dados. Mantenha as verificações no servidor. Como o hook lê a busca, envolva seu consumidor em `<Suspense>` em telas pré-renderizadas. Veja o [guia de useSearchParams](https://nextjs.org/docs/app/api-reference/functions/use-search-params).

## Aparência

```sh
npm run theme:manage
npm run theme:list
npm run theme:add -- --name ocean --label Oceano
npm run theme:duplicate -- --source ocean --name ocean-alt
npm run theme:configure -- --name ocean --default
npm run token:configure -- --theme ocean --name primary --mode light --value "#2563eb"
npm run token:configure -- --theme ocean --name primary-foreground --mode light --value "#ffffff"
npm run token:add -- --theme ocean --name brand --value "#0d9488"
npm run token:list -- --theme ocean
npm run token:remove -- --theme ocean --name brand --dry-run
npm run theme:remove -- --name ocean-alt --dry-run
```

`theme:manage` e `token:manage` agrupam as ações. Modos de edição de tokens são light, dark e both (padrão). O tema default e o padrão ativo são protegidos contra remoção. Os tokens estruturais vêm dos blocos principais de globals.css. As alterações são sobreposições na configuração do starter. Ao mudar a base manualmente, rode `npm run core:sync`. Não edite arquivos gerados.

O editor aceita hex de 3, 6 ou 8 dígitos, OKLCH simples, transparent e medidas em rem, em, px ou %. Para cores estruturais use cores e para radius use medidas. O alerta de contraste compara pares de cores hex de seis dígitos explicitamente definidos no mesmo modo. Confira também estados de foco e contraste visual nos dois modos. Um token livre cria uma variável CSS, por exemplo `var(--brand)`. Classes do Tailwind exigem mapeamento no bloco @theme.

```tsx
const { themes, theme, setTheme, setMode, toggleMode } = useTheme();
const { setTokens, resetTokens } = useTokens();
setTheme("ocean"); // depois de criar a paleta
setMode("dark");
setTokens({ primary: "#2563eb", radius: "0.75rem" });
```

- `theme`, `themes` (id e label), `defaultTheme` e `setTheme(id)` gerenciam a paleta. A escolha é armazenada no navegador quando disponível.
- `mode`, `modes`, `resolvedMode`, `isLight`, `isDark` e `isSystem` indicam a aparência. Aguarde `isReady` para renderizar detalhes dependentes do navegador. `setMode` aceita light, dark ou system. `toggleMode()` alterna claro e escuro. `resetTheme()` restaura paleta padrão e modo do sistema.
- `tokens`, `colors`, `radius` e `getToken(nome)` leem os valores declarados na base e na paleta, incluindo sobreposições em memória. Para CSS arbitrário calculado pelo navegador, use getComputedStyle.
- `setToken(nome, valor)`, `setTokens(objeto)`, `resetToken(nome)` e `resetTokens()` mudam a página atual. Trocar de paleta ou recarregar descarta os ajustes temporários. Para mudanças permanentes use a CLI.

## Formatação

```ts
import { createFormat } from "@/core/format/format";
const f = createFormat("pt-BR", "America/Sao_Paulo");
f.date(new Date());
f.currency(1500, "USD", { locale: "en-US" });
f.percent(0.25);
f.relativeTime(-2, "day");
```

No cliente, `useFormat()` oferece os mesmos métodos e acompanha o idioma ativo ou o padrão do ambiente. Também inclui `time`, `dateTime` e `number`. As opções seguem Intl e aceitam locale por chamada. Use instantes com fuso explícito para evitar mudança involuntária de dia.

## Idiomas opcionais

```sh
npm run module:add -- --name i18n --locale pt-BR --languages en-US,es-ES
npm run module:configure -- --name i18n --detect true --persist true
npm run language:manage
npm run language:list
npm run language:add -- --locale fr-FR
npm run language:configure -- --locale fr-FR --label Français --direction ltr
npm run language:remove -- --locale fr-FR --dry-run
npm run translation:manage
npm run translation:add -- --key home.save --value Salvar
npm run translation:configure -- --key home.save --locale en-US --value Save
npm run translation:list -- --locale pt-BR
npm run translation:check
npm run translation:rename -- --key home.save --to home.submit --dry-run
npm run translation:remove -- --key home.save --dry-run
npm run translation:edit
npm run module:remove -- --name i18n --dry-run
```

Para mudar o idioma principal use `language:configure -- --locale en-US --default` depois de completar as traduções. O padrão define o autocomplete. Revise consumidores ao remover ou renomear chaves. Remover sem locale afeta todos os idiomas. A verificação aponta ausências e parâmetros divergentes sem bloquear o build. Arquivos editáveis ficam em `src/core/i18n/messages/<idioma>/<contexto>.json`. Após editar o JSON, execute `npm run translation:check` e `npm run core:sync`.

```tsx
import { useLanguage } from "@/core/i18n";
const { t, languages, setLanguage } = useLanguage();
t("common.welcome", { name: "Ada" });
setLanguage("en-US");
```

`language`, `languages`, `defaultLanguage`, `detectedLanguage`, `timezone` e `direction` descrevem a seleção. `isReady` e `isLoading` distinguem hidratação. `resetLanguage()` seleciona o padrão. `hasTranslation(key)` confere a chave no idioma atual. `getTranslation` equivale a t. `getTranslations(namespace?)` reúne o catálogo com fallback. As preferências usam cookie de sessão ou de um ano quando persist está ativo. A detecção também respeita NEXT_PUBLIC_AUTO_DETECT_LOCALE.

No servidor use `const { t } = await getLanguage()` de `@/core/i18n/server`. A função consulta cookies e Accept-Language, então mantenha o conteúdo dependente da requisição dentro de Suspense. Não há prefixos de idioma na URL. O catálogo é compartilhado com o navegador. Use apenas textos públicos. A interpolação cobre marcadores simples como {name}. Não inclui tradução automática, pluralização ICU ou carregamento por demanda.

## Sessão opcional

Com cliente habilitado, importe `useSession` de `@/core/session/use-session`. Além dos [estados e métodos do módulo](README.md#módulo-de-sessão), use `roles`, `hasRole("admin")`, `hasAnyRole(["admin","editor"])` e `hasAllRoles(["editor","publisher"])`. O arquivo é de edição livre. Instalações anteriores preservam o hook existente.
