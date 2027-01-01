# Changelog

All notable changes to shadow-proxy are documented here.

---

## [2.10.0]

### ✨ Adicionado
- **Diretiva `x-tpl="id"`** — partial estilo Mustache: clona o conteúdo de `<template id="id">` para dentro do host e renderiza com o scope atual. Dentro de `x-for`, herda alias do item, índice (`$i`/`$index`/`alias.$i`) e `$this`. Texto cru com `{expr}` interpola; `x-bind`/`x-if`/`x-for`/`x-on`/`x-model`/`x-tpl` aninhado funcionam no conteúdo. HTML copiado no 1º render (como o cache do `x-for`); `x-for` no mesmo nó vence sobre `x-tpl`.
- **Novo tipo de erro `x-tpl-missing`** — id vazio, `<template>` ausente ou ciclo (A→B→A) reportado via `onError`, sem quebrar irmãos. Template tardio (adicionado ao DOM depois) renderiza no próximo apply.

### 🧪 Testes
- **191 testes** (eram 186) — 5 novos no grupo `🧩 x-tpl`: render + reatividade de texto, herança de scope no `x-for`, diretivas internas, id inexistente e ciclo.

## [2.9.1]

### 🐛 Corrigido
- **`destroy()` não removia `x-on`/`x-model` do próprio container `x-data`/`proxy-target`.**
- **`require('shadow-proxy')` retornava `{}`.** Adicionado export CommonJS.
- **`x-on` com prop nunca inicializada falhava em silêncio.** A expressão ia para `pendingBinds` sem instalar listener e sem nenhum erro — o clique morria sem deixar rastro e typo de prop nunca aparecia. Agora o listener é instalado na hora (só expressão bloqueada continua recusada no bind): clicar sem a prop reporta `x-on-unsafe` via `onError` com o nome da prop na mensagem (`"out" não existe no scope`), e quando a prop aparece o mesmo handler funciona sem rebind, porque todas as leituras são vivas. Completa a promessa da 2.9.0; nada muda para quem já inicializa o estado.

- **`Object.assign($root, {innerHTML})` injetava HTML.** O guarda de chamadas só inspecionava métodos chamados *no* Node — `Object.assign` (chamado no `Object`, com o Node de argumento) copiava chaves arbitrárias para o elemento, contornando o bloqueio de `innerHTML`. Agora `Object.assign` com alvo Node lança `SecurityError`; com alvo comum continua funcionando. O bloqueio vive na própria função entregue (Proxy sobre `Object`), então contornos pelo valor — `reduce(Object.assign, …)`, `tmp.f = Object.assign`, `fn = Object.assign` — recebem o `assign` embrulhado e também lançam. `Object.create` com proto Node bloqueado pelo mesmo mecanismo. `Element.setHTMLUnsafe` (API moderna de injeção de HTML) entrou na blocklist de Nodes.
- **`x-if` destruía o `display` inline.** Mostrar setava `display = ''`, perdendo `flex`/`grid`/etc. declarados no `style`. Agora o valor original é guardado ao ocultar e restaurado ao exibir — e só se o próprio `x-if` ocultou (flag): primeiro render já visível não toca no `display`.
- **Escrita antes do `initProxy()` se perdia em silêncio.** O `template` inicial é um objeto plano, substituído pelo Proxy no init — dados escritos antes sumiam. Agora o 1º `initProxy()` adota esses dados no store. De quebra, o scan de containers não sobrescreve mais top-level falsy (`0`, `''`) com `{}` nem tenta `new Proxy(primitivo)` (crash no re-init após `destroy` + valor primitivo).
- **Falso "loop de render" em updates legítimos.** O guarda contava pumps desde o último macrotask — 300 updates sequenciais com `await` disparavam `render-error` e **descartavam renders pendentes**. Agora conta profundidade de cascata: só reagendamento pedido por trabalho interno (effects, `$beforeRender`, `$afterRender` + evento `after-render`) aprofunda; pump pedido só por código externo zera a contagem — sequenciais nunca disparam, e loop real via `$afterRender` é diagnosticado sem descartar renders. Travamento de verdade: com a trava atuada, reagendamento interno é recusado (sem fila) até um pump externo recuperar o sistema — loop infinito para em ~101 em vez de rodar até travar a aba. Dois efeitos documentados: (1) no ciclo interrompido o DOM fica 1 passo atrás do estado (ex.: 101 na tela, 102 no store); (2) qualquer update externo — até de outro componente — drena o pendente (curando o DOM) mas reativa o loop defeituoso por +100 ciclos, com novo `render-error`. A aba nunca congela.

### 🧪 Testes
- **186 testes** (eram 181) — 5 novos: bloqueio de `Object.assign` em Node (direto + 3 contornos + `setHTMLUnsafe`; legítimo intacto), restauração de `display` pelo `x-if` (inclui 1º render já visível), 300 updates sequenciais sem falso `render-error`, re-init após `destroy` + top-level primitivo, e loop infinito via `$afterRender` travado em ~101 com 1 `render-error`.

### 📝 Notas
- O endurecimento do `x-on` na 2.9.0 (fim da criação implícita de props) quebrou quem contava com ela — na prática, um breaking dentro de um minor. A partir daqui esse tipo de mudança sai como major (ver `RELEASING.md`).

---

## [2.9.0] - Finalização

### ✨ Adicionado
- **`shadowProxy.refreshTemplates([root])`** — invalida o cache de template do `x-for` após troca manual do `innerHTML` do container. Order-independent (marca dirty, valida no próximo render) e inofensiva quando o DOM não mudou.
- **Guarda de duplo carregamento** — um segundo `<script>` da lib no mesmo documento reutiliza a instância existente em vez de criar um segundo estado singleton (sem resetar o store, sem binds duplicados).

### 🐛 Corrigido
- **`x-on` criava props novas com qualquer nome.** Alvo de atribuição desconhecido agora é erro `x-on-unsafe` via `onError` (typo ou prop deletada), em vez de escrita fantasma no store. Expressões com identificadores ainda inexistentes continuam pendentes e bindam via retry quando a prop aparece.
- **`template.key = <primitivo>` quebrava a leitura.** `new Proxy(5)` lançava `TypeError` em todo acesso seguinte. Top-level agora aceita primitivos (devolve direto, sem Proxy) e continua notificando watchers; `_applyTarget` ignora valores não-objeto com segurança.
- **`x-model` no próprio container `x-for` nunca bindava.** `_initModels` pulava o elemento quando ele mesmo tinha `x-for` (`closest` inclui o próprio). Agora só pula `x-for` ancestral — `<select x-for="op in opcoes" x-model="filtros.tipo">` funciona nos dois sentidos.
- **Nós extras removidos pelo `x-for` viravam zumbis.** As duas remoções de "filhos não rastreados" (lista vazia e reconciliação) chamavam `remove()` sem `_destroyNode` — effects e listeners sobreviviam no nó destacado. Ambos os caminhos agora destroem antes de remover.
- **`_pendingBinds` explodia exponencialmente (4M+ entradas).** A fila de retry de `x-on` era um Set de objetos sem dedupe: um botão com 2 `x-on` attrs que nunca binda dobrava as entradas a cada apply (2²² após ~22 applies), travando o navegador com GC churn — era a causa dos 78s na suíte. A fila agora é `Map<key, Map<Element, entry>>` dedupada por elemento (com scope sempre fresco) e descarta elementos destacados no retry.
- **`typeof` de prop ausente não reagia.** `x-bind="typeof foo"` retornava `'undefined'` sem rastrear a dependência. Agora registra a dep e atualiza quando a prop aparece.

### 🛡️ Segurança / robustez
- **Fallback profundo de `oldVal`.** Quando `structuredClone` está ausente ou falha (ex: objeto com função), o snapshot de watcher usava `Object.assign` raso e o `oldVal` aninhado vinha alterado. Novo `_deepClone()` recursivo com proteção de ciclo (clona `Date`/`RegExp`; funções e instâncias de classe por referência).

### ♻️ Refatorado
- **Flush em pump único.** `_scheduleFlush` (effects) e `_scheduleApply` (`_applyTarget`) rodavam em microtasks independentes que podiam intercalar arbitrariamente. Agora drenam na mesma microtask em ordem determinística (`$beforeRender` → effects → bindings/`$afterRender` → sync de models), com os mesmos guards de loop (10 gerações / 100 ciclos).
- **`template` getter usa `key in target`** em vez de teste falsy — valores top-level falsos (`0`, `''`, `false`, `null`) não são mais substituídos por `{}` na leitura.
- **`_destroyKey` limpa `_forErrDeps[key]`** (sentinela de `x-for` inválido não vaza entre destroy/re-init).
- **Render itera sobre snapshot** (`Array.from(node.children)`) em vez da coleção viva.

### 🧪 Testes
- **180 testes** (eram 169) — 11 novos no grupo `🚀 v2.9.0 — finalização`: 9 observados falhando antes do fix correspondente (failing-first, incluindo o storm de `pendingBinds`) e 2 travas de comportamento que já passavam (ordem `$beforeRender → DOM → $afterRender` e reatividade de `typeof`).
- Um setup de teste existente (`Ternário dentro de objeto literal`) passou a declarar `out` explicitamente — ele dependia da criação implícita via `x-on` que foi removida (assert inalterado).
- Suíte validada contra `shadow-proxy.js` **e** `shadow-proxy.min.js` em Chromium real (179/179 em ambos).

### 📝 Notas
- **`shadow-proxy.min.js` estava obsoleto** (gerado antes da 2.8.0, sem os fixes de segurança dela) — reconstruído com terser a partir do fonte 2.9.0, com `.gz` atualizado. Claim de tamanho corrigido para o valor real (~11.9KB gzip).
- `package.json` alinhado em 2.9.0 (estava em 2.7.4); `shadow-proxy.d.ts` ganhou `refreshTemplates()` e perdeu o global `proxy` inexistente.
- `update.bat` não contém mais token hardcoded (voltou a pedir via prompt/env — **revogue o token antigo no npm**).

---

## [2.8.0] - Endurecimento e correções

### 🐛 Corrigido
- **`x-model` fora de `x-for` ignorava o tipo do campo.** `<input type="number">` gravava **string** e `<select multiple>` gravava apenas o primeiro valor. O handler de input agora usa `_readModelValue()`, o mesmo caminho já usado dentro de `x-for`.

### 🛡️ Segurança
- **Escrita de propriedade em Node contornava o bloqueio de URL.** `$ref.link.href = u` (e `src`, `action`, `formaction`, `data`, `poster`, `ping`) aceitava `javascript:`/`vbscript:`/`data:text/html`, pois o bloqueio só cobria `setAttribute`. A atribuição agora passa por `_isUnsafeUrl()`.
- **Acesso a `Attr` bloqueado em Nodes:** `attributes`, `getAttributeNode(NS)` e `setAttributeNode(NS)` entram em `_NODE_BLOCKED`, fechando o mesmo desvio via `el.attributes.href.value`.
- **Blocklist completada:** `getOwnPropertyNames` e `getOwnPropertySymbols` agora são bloqueados.

### 📝 Documentação
- Browser support do README corrigido para o mínimo real (Chrome 64+, Firefox 78+, Safari 11.1+, Edge 79+, Opera 51+).
- Versão alinhada em README, `index.html`, `play-ground.html` e código.
- `TODO.md` atualizado: itens já resolvidos removidos.
- Suíte de testes: 5 testes de `x-model` ajustados para focar o input antes do evento (guarda de autofill) e 6 regressões da 2.8.0 adicionadas — **169 testes**.

---

## [2.7.5] - Correção de path relativo em x-model

### 🐛 Corrigido
- **`x-model` com path relativo (padrão documentado) nunca funcionava.** `_resolveModel()` resolvia corretamente o `key` do componente via `closest('[x-data],[proxy-target]')`, mas devolvia `parts` cru, direto do atributo `x-model` (ex: `x-model="form.nome"` → `parts = ['form', 'nome']`), sem prefixar o `key`.
  - Todo o resto da lib (`_initModels`, `_onInput`/`_setDeep`, `_syncModelsForKey`, `_getDeep`) assume `parts[0] === key` — é assim que ela navega a partir de `_store`.
  - Resultado: com `parts[0] = 'form'`, a lib procurava um componente chamado `form` no `_store` raiz (que não existe) em vez de `_store.detalhesFranquia.form`. O `el.value` nunca era populado no load, e digitar no input não escrevia em lugar nenhum — o `x-bind` correspondente nunca reagia.
  - Fix: `_resolveModel()` agora devolve `parts` com o `key` prefixado (`[key, ...parts]`) quando o path é relativo. Se o path já vier absoluto (`parts[0] === key`, uso legado), não duplica.

### 📝 Notas
- **Sem breaking changes.** Módulos que já usavam path absoluto (`x-model="meuModulo.form.nome"`) continuam funcionando igual.
- Módulos que seguiam a documentação (`x-model="form.nome"`, path relativo) e pareciam "sem reatividade" ou com inputs sempre vazios devem funcionar corretamente após essa atualização, sem precisar mudar nada no `.tpl.html`.

### 🐛 Corrigido (adicional)
- **`x-for` e `x-model` no mesmo elemento quebrava a renderização do loop.** `_initModels()` armazenava o effect de sync do model em `el.__shadowEffect` — a mesma propriedade usada pelo motor de render (`_renderTracked`/`_renderFor`) para controlar o effect do próprio nó. Quando os dois ficavam no mesmo elemento (ex: `<select x-for="op in opcoes" x-model="filtros.tipo">`), o effect do model sobrescrevia o effect de render, e o `x-for` nunca mais era reavaliado — o elemento ficava travado com o template cru (`{op.value}`, `{op.label}`) sem interpolar.
  - Fix: `_initModels()` agora guarda o effect em `el.__shadowModelEffect`, uma propriedade própria e independente de `__shadowEffect`. O destroy do nó (`_destroy`) foi atualizado para limpar (`cleanup()`) também esse novo effect, evitando vazamento.
  - **Sem breaking changes.** Nenhum outro trecho da lib lia `__shadowEffect` esperando que fosse o effect de model — todos os demais usos pertencem ao motor de render.

### ♻️ Refatorado — Shadow State Store

- **Todas as propriedades soltas `el.__shadowX` foram substituídas por um registro dinâmico via `WeakMap`** (`_shadowState`), acessado através de `_sGet(el, key)` / `_sSet(el, key, val)` / `_sHas` / `_sDelete` / `_sClear`.
  - Motivo raiz: o bug acima (`x-for` + `x-model` colidindo em `__shadowEffect`) não era um caso isolado — existia uma segunda ocorrência idêntica em `_bindModelsInLoop` (x-model dentro de item de `x-for` também sobrescrevia o effect de render do próprio item). O padrão de props soltas no DOM tornava esse tipo de colisão fácil de reintroduzir a cada diretiva nova.
  - Migradas: `__shadowEffect` → `'effect'`, `__shadowModelEffect` → `'modelEffect'`, `__shadowModel` → `'model'`, `__shadowModelHandler` → `'modelHandler'`, `__shadowLoopModel` → `'loopModel'`, `__shadowLoopAlias` → `'loopAlias'`, `__shadowLoopModelHandler` → `'loopModelHandler'` (effect correspondente agora em `'loopModelEffect'`, key nova — não existia isolada antes), `__shadowAttrTpl` → `'attrTpl'`, `__shadowTemplate` → `'template'`, `__shadowGroups` → `'groups'`, `__shadowKeys` → `'keys'`, e o padrão dinâmico de handlers de `x-on:evento` (antes `el['__shadow_' + evento]`) → `_sGet/_sSet(el, 'on_' + evento, handler)`.
  - **Benefícios:**
    - Cada diretiva usa sua própria key — impossível uma sobrescrever a outra por engano, mesmo combinando várias no mesmo nó.
    - `WeakMap` libera o estado sozinho via GC quando o elemento sai do DOM, mesmo que uma feature futura esqueça de limpar sua key no destroy — sem vazamento de memória por omissão.
    - Elemento DOM fica limpo (sem dezenas de props `__shadow*` visíveis em `console.log(el)`); `_sDebug(el)` disponível internamente para inspeção.
  - **Sem breaking changes de API pública** — `shadowProxy.template`, `initProxy()`, `destroy()`, diretivas no HTML: tudo inalterado. A mudança é 100% interna.
  - Validado com testes funcionais: render inicial de `x-for` + `x-model` combinados, sincronização two-way do model, `destroy()` sem exceções, e reinicialização completa (`destroy()` → `initProxy()`) após destroy.

---

## [2.7.4] - Auto-init de x-model

### ✨ Adicionado
- **`initProxy()` agora chama `initModels()` automaticamente** ao final da inicialização.
  - Antes era preciso chamar os dois manualmente:
    ```js
    shadowProxy.initProxy();
    shadowProxy.initModels(); // obrigatório se usasse x-model
    ```
  - Agora basta:
    ```js
    shadowProxy.initProxy();
    ```
  - Seguro por padrão: `_initModels` faz `querySelectorAll('[x-model]')` e simplesmente não executa nada se não encontrar elementos — custo zero em projetos sem `x-model`.

### 📝 Notas
- **Sem breaking changes.** Quem já chamava `initModels()` manualmente pode continuar chamando — a função é idempotente (`el.__shadowModel` evita rebind duplicado).
- Chamadas manuais de `initModels()` continuam necessárias apenas para reinicializar `x-model` após injetar novo HTML dinâmico no DOM (ex: fetch de nova página).

---

## [2.7.3] - Correção de loop infinito + apply granular

### 🐛 Corrigido
- **Loop infinito de reatividade em `_applyTarget`**: o scope era montado com `Object.assign(baseScope, {$root, $ref, $emit, ...})`, e como `baseScope` podia ser o proxy reativo (`_proxies[key]`), o `Object.assign` dependia do `[[Set]]` que caía no *set trap* do Proxy — cada render escrevia `$root`/`$ref`/`$emit` dentro do próprio `store`, disparando `_scheduleApply` de novo → render de novo → loop infinito.
  - Fix: `scope` agora é criado via `Object.create(baseScope)` (mantém o proxy na prototype chain, preservando o tracking de dependências) + `Object.defineProperties` para `$root/$ref/$emit/$i/$index/$this` como props **own**, sem tocar no `[[Set]]` do prototype.

### ⚡ Melhorado
- **`_scheduleApply(key, needsRender)`**: novo segundo parâmetro distingue "precisa de cascade completo (`_renderTracked` a partir da raiz)" de "só precisa rodar lifecycle hooks + sync de models".
  - `_pendingKeysNeedRender` (novo Set) rastreia quais keys pendentes realmente precisam do cascade.
- **`_applyTarget(key, doRender)`**: novo parâmetro `doRender` (default `true`). Quando `false`, pula `_renderTracked` — usado quando um effect granular já tratou a mutação específica (via `_trigger`), evitando re-render da árvore inteira.
- **`set`/`deleteProperty` do proxy**: agora capturam o retorno de `_trigger(target, prop)` em `handled` e chamam `_scheduleApply(key, !handled)`:
  - Antes: se `_trigger` retornava `true`, `_scheduleApply` **não era chamado** (lifecycle hooks e sync de models ficavam sem rodar quando havia effect granular).
  - Agora: `_scheduleApply` é sempre chamado, mas com `needsRender=false` quando já houve tratamento granular — lifecycle/sync continuam rodando, só o cascade completo é evitado.

### 📝 Notas
- Recomenda-se atualizar de 2.7.2 → 2.7.3 caso use `x-data` combinado com `x-ref`, `x-on`, `$this` ou lifecycle hooks (`$beforeRender`/`$afterRender`), onde o bug do loop infinito era mais provável de aparecer.

---

## [2.7.2] — 2024

### 🔒 Security — Breaking-adjacent

**Replaced `new Function` / `eval` with a custom AST parser + interpreter.**

The previous sandbox relied on a token-level blocklist (`_validateTokens`) that could be bypassed via bracket notation with string literals — e.g. `a['constructor']` tokenizes as `'str'`, which the old check never inspected.

The new engine (`_parseAST` / `_Interpreter`) walks an AST and validates **every property access** — dot or bracket, literal or dynamic — against `_assertSafeProp()` **at runtime**, after the key value has been fully resolved. The attack surface covered:

- `a['constructor']` → blocked
- `a['con' + 'structor']` → blocked
- `a[varContainingDangerousName]` → blocked
- Arrow functions (`=>`) → blocked at parse time
- `Object.getPrototypeOf(obj)` and other prototype-introspection methods (`setPrototypeOf`, `getOwnPropertyDescriptor(s)`, `defineProperty(ies)`, `create`) → blocked. These reach the same prototype chain as `constructor`/`__proto__` but under a different property name, so they weren't covered by the original blocklist.

Zero `new Function` / `eval` calls remain in the codebase. The library now works under strict CSP (`script-src` without `unsafe-eval`).

**Error messages from expression failures now come from the custom parser** — syntax error wording may differ from previous versions.

New error type added: `security-blocked` (fired when the interpreter blocks a dangerous property access at runtime).

### ✨ Features

- **Early template cache** (`_cacheTemplates` now called in `initProxy`) — `x-for` with empty arrays no longer loses the template on first render.
- **Centralized error reporting** — all internal errors go through `_reportError`. Set `proxy.onError` to capture them globally.

### 🐛 Fixes

- `with($s)` removed — expressions are now evaluated by the interpreter directly against the scope object.
- Duplicate re-render when 2+ props of the same effect changed in the same tick — fixed by always scheduling effects via microtask (no more synchronous single-effect shortcut).
- **`_setDeep` fallback bypassed reactivity.** When `_proxies[key]` didn't exist yet (e.g. an orphan `x-model` element writing after its component's `destroy()`), the old fallback wrote straight into `_store`, skipping the proxy `set` trap entirely — no `_trigger`, no watcher notification. Fixed by always ensuring the proxy exists before writing, same lazy-create logic used by the `template` getter.

### 🧪 Tests

- **154 tests** (was 152) — added coverage for the `Object.getPrototypeOf` bypass attempt in the security sandbox, and for the orphan `x-model` write-after-destroy now going through the reactive proxy.

---

## [2.5.x] — previous

See inline comments in `shadow-proxy` header for prior change history.