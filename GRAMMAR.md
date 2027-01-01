# Gramática das expressões — shadow-proxy

**Status: congelada desde a v2.9.0.** Este documento é o contrato da linguagem de
expressões. Qualquer mudança no comportamento descrito aqui segue
[RELEASING.md](./RELEASING.md): correção de bug que aproxima o código deste texto
é `patch`; ampliação (novo operador, novo global) é `minor`; remoção ou mudança
de precedência/resultado é `major`.

Implementação de referência: o tokenizador, o parser e o interpretador em
`shadow-proxy.js` (sem `eval`/`new Function` em nenhum caminho).

## 1. Onde expressões aparecem

| Contexto | Aceita | Avaliação | Falha ⇒ |
|---|---|---|---|
| `x-bind="…"` | expressão (ou `;`-lista, vale a última) | leniente: prop ausente ⇒ `undefined` | `undefined`, erro via `onError` |
| `x-if="…"` | expressão | verdade/falsidade JS (`!!valor`) | `false`, erro via `onError` |
| `x-for="…"` | uma das 3 formas (§9); a lista é expressão | leniente | lista vazia, erro via `onError` |
| `x-key="…"` | expressão | leniente, `String(valor)` | chave automática (§9) |
| `x-tpl="…"` | **não é expressão**: é um id de `<template>` (§16) | — | — |
| `x-on:ev="…"` | expressão (atribuições fazem sentido aqui) | **estrita**: identificador desconhecido ⇒ `ReferenceError` via `onError`, sem criar prop | nada executa |
| texto e atributos `{…}` | expressão única, sem `}` dentro (§11) | leniente | texto original preservado |
| `x-model="…"` | **não é expressão**: é um caminho (§10) | — | — |

## 2. Literais

- **Números:** `42`, `3.5`, `.5`, `1e3`, `1E-3`, `2e+4`. Sem hex/octal/binário
  (`0x1F`, `0o7`, `0b1` são erro de sintaxe). `1.` (ponto sem dígito) é erro.
- **Strings:** `'...'` ou `"..."`. Escapes reconhecidos: `\\`, `\'`, `\"`,
  `\n`, `\t`, `\r`. Qualquer outro escape perde a barra (`\b` ⇒ `b`,
  `\u0041` ⇒ `u0041`). Sem crase: template literals não existem.
- **`true`, `false`, `null`, `undefined`.**
- **Arrays:** `[1, 'a', x]`, aninhados. Sem buracos (`[1,,2]` é erro) e sem
  vírgula final (`[1,]` é erro).
- **Objetos:** `{ nome: 'a', 'k-b': 1 }`. Chave = identificador ou string.
  Sem shorthand (`{x}` é erro), sem chave computada, sem método, sem spread,
  sem vírgula final. Chave bloqueada (§12) é erro de segurança.

## 3. Identificadores

Letras Unicode, `_`, `$` + dígitos (não no início): `nome`, `_x`, `$i`,
`João`, `ação1`. Resolvem contra o scope do componente; o que não está no
scope nem nos globals seguros (§12) é `undefined` (leniente) ou
`ReferenceError` (estrito, §1).

## 4. Operadores (precedência, do mais forte ao mais fraco)

| Nível | Operadores | Notas |
|---|---|---|
| pós-fixo, chamada, membro | `x++` `x--` `f()` `a.b` `a[k]` `?.` `?.[]` `?.()` | §5, §6 |
| unário / pré-fixo | `typeof x` `!x` `-x` `+x` `++x` `--x` | `typeof` de prop ausente ⇒ `'undefined'` **e reage** quando ela aparece |
| potência | `**` | associativo à direita; **aceita unário à esquerda** (`-2 ** 2` ⇒ `4`, diferente do JS) |
| multiplicativo | `*` `/` `%` | |
| aditivo | `+` `-` | `+` concatena como no JS |
| relacional | `<` `>` `<=` `>=` | |
| igualdade | `==` `!=` `===` `!==` | `==` com coerção, como no JS |
| e-lógico | `&&` | curto-circuito, devolve o operando |
| ou-lógico | `\|\|` | curto-circuito, devolve o operando |
| coalescência | `??` | `l ?? r`; **pode misturar com `&&`/`\|\|` sem parênteses** (diferente do JS) |
| ternário | `a ? b : c` | associativo à direita; ramos aceitam qualquer expressão |
| atribuição | `=`, `+=`, `-=`, `*=`, `/=`, `%=`, | associativa à direita; alvo = identificador ou membro (§7) |
| sequência | `;` | `a; b` executa ambas, vale a última |

**Não existem:** `&` `|` `^` `~` `<<` `>>` `>>>` (bit a bit), `in`,
`instanceof`, `new`, `delete`, `void`, operador vírgula (`a, b` é erro),
arrow functions (`=>` é erro), spread, `?.` seguido de template.

## 5. Acesso a membro e encadeamento opcional

- `a.b`, `a[k]`, `a.b.c`, mistos à vontade. Chave computada aceita qualquer
  expressão (`a[b + c]`).
- `a?.b`, `a?.[k]`, `f?.(args)` funcionam como no JS.
- **Leitura é leniente:** base `null`/`undefined` ⇒ `undefined`, mesmo sem
  `?.` (`a.b` com `a` nulo ⇒ `undefined`, não lança — diferente do JS).
- **Chamada não é:** chamar método em base nula lança `TypeError`, salvo com
  `?.` / `?.()`.
- **`f()()` é bloqueado:** o callee precisa ser identificador ou acesso a
  membro; qualquer outra forma (ex.: resultado de chamada) ⇒ `SecurityError`.

## 6. Chamadas

- `fn(args)` — `this` é `null`; `obj.met(args)` — `this` é `obj`.
- Métodos dos globals seguros funcionam: `Math.max(1, 2)`, `JSON.parse(s)`,
  `'a,b'.split(',')`, `lista.map(...)` — **exceto que callbacks são
  impossíveis** (não há arrows nem `function`), então métodos que exigem
  callback não servem para nada aqui.
- Valores retornados passam por guarda: nunca vaza `Window`, `Document`,
  `Function` nem o store bruto.

## 7. Atribuição e `++`/`--`

- Alvo válido: identificador (`x = 1`, `x++`) ou membro (`a.b = 1`,
  `a[k] += 2`). Qualquer outro alvo ⇒ erro de sintaxe.
- `++x`/`--x` devolvem o novo valor; `x++`/`x--` devolvem o antigo.
- Em `x-on` (modo estrito), atribuir a identificador que **não existe** no
  scope ⇒ `ReferenceError` via `onError`; nenhuma prop é criada.
- Escrita bloqueada: props de globals seguros (`Math.x = 1`), props `on*` em
  nós do DOM, qualquer prop/chave das listas §12.
- Atribuir URL `javascript:`/`data:`-perigosa a `href`, `src`, `action`,
  `formaction`, `data`, `poster` ou `ping` de um nó ⇒ `SecurityError`.

## 8. Sequências com `;`

`saldo = saldo - v; total = total + v` executa em ordem e a expressão vale o
último resultado. `;` vazio entre statements é tolerado (`a;;b`).

## 9. `x-for` — as 3 formas

```
alias in lista
alias, idx in lista
alias in lista as idx
```

- Só `in` separa alias da lista (`of` é erro de sintaxe → `x-for-syntax`).
- `alias`/`idx` são identificadores (§3, Unicode ok). A lista é uma expressão
  qualquer — mas precisa resultar em **Array**: qualquer outra coisa (objeto,
  string, `null`) rende zero itens, sem erro.
- `x-key="expr"`, no mesmo nó: `String(valor)` vira a chave do item;
  `null`/`undefined` usa o fallback (primitivos: `prim_<valor>`; objetos: id
  estável interno). Chaves duplicadas ganham sufixo `__2`, `__3`, …
- Filhos com `x-static` ficam **fora** do template e são preservados (ex.:
  `<option value="">` dentro de um `<select x-for>`).
- O template é o `innerHTML` original do container, cacheado no 1º render.
  Quem troca esse HTML na mão precisa chamar `refreshTemplates()`.

## 10. `x-model` — caminho, não expressão

Sintaxe: `a.b.c`, com colchete **numérico** opcional (`a[0].b`). Colchete
não-numérico não é interpretado. A primeira parte é a key do store, resolvida
contra o `[x-data]`/`[proxy-target]` ancestral mais próximo (se o caminho já
começa com a key, não duplica). Qualquer parte bloqueada (§12) ⇒ erro
`model-path`, sem bind e sem escrita.

Coerção de valores: checkbox ⇔ booleano (`checked`); radio ⇔ igualdade com
`String(valor)`; `select multiple` ⇔ array de strings; `number`/`range` ⇒
`Number` quando não-vazio; demais ⇒ string (`null`/`undefined` viram `''`).

## 11. Interpolação `{…}`

Vale para `x-bind` com chaves (`x-bind="R$ {preco}"`) e para **qualquer
atributo** cujo valor contenha `{` (o template original é guardado; todo
re-render interpola do original, nunca do valor já interpolado).

Regra, em ordem: captura `{`…`}` sem `}` dentro; `trim`; se for quantificador
(`{3}`, `{2,5}`) preserva; se não parsear como expressão, preserva (JSON
`{"a":1}` passa intacto, **sem erro**); senão avalia — `null`/`undefined`
viram `''`, o resto vira string.

Casos especiais em atributos:

- `on*` e `srcdoc` com `{` ⇒ interpolação recusada + `security-blocked`.
- Atributo booleano (`disabled`, `checked`, `selected`, `readonly`,
  `required`, `hidden`, `multiple`, `autofocus`, `open`, `async`, `defer`,
  `novalidate`, `autoplay`, `controls`, `loop`, `muted`, `reversed`, `inert`)
  cujo valor inteiro é um único `{expr}`: presente quando o valor é truthy
  (a string `'false'` conta como desligado), removido quando falsy; a prop DOM
  é sincronizada junto (`readonly` ⇔ `readOnly`, `novalidate` ⇔ `noValidate`).
- Atributo de URL (`href`, `src`, `action`, `formaction`, `xlink:href`,
  `data`, `poster`, `srcset`): valor `javascript:`/`vbscript:`/`data:text/html`
  (após remover controles e lowercase — `data:image/...` é permitido) nunca é
  escrito; erro `security-blocked`.

## 12. Nomes livres, globals seguros e bloqueios

Reservados do tokenizer (não são lookups): `true`, `false`, `null`,
`undefined`. `typeof` é operador (§4). `event` é nome conhecido: só tem valor
dentro de `x-on` — e uma prop do store chamada `event` sombreia o evento DOM.

Globals-objeto (leitura e métodos liberados, **escrita bloqueada**):
`Math`, `JSON`, `Date`, `Number`, `String`, `Boolean`, `Array`, `Object`,
`parseInt`, `parseFloat`, `isNaN`, `isFinite`.

Bloqueados em **qualquer** acesso a membro (`a.b`, `a['b']`, chave de objeto,
parte de `x-model`):

```
constructor prototype __proto__ __raw
__defineGetter__ __defineSetter__ __lookupGetter__ __lookupSetter__
caller callee arguments call apply bind
getPrototypeOf setPrototypeOf getOwnPropertyDescriptor getOwnPropertyDescriptors
defineProperty defineProperties getOwnPropertyNames getOwnPropertySymbols
```

Bloqueados como **identificador livre** (a lista acima, mais estes —
lançam `SecurityError`, nunca resolvem contra o scope):

```
eval Function fetch XMLHttpRequest WebSocket Worker
window document globalThis global navigator alert confirm prompt
setTimeout setInterval clearTimeout clearInterval
requestAnimationFrame cancelAnimationFrame
import require
Reflect Proxy Symbol WeakMap WeakSet WeakRef
atob btoa postMessage
```

(Nomes ambíguos como `parent`, `location` ou `process` **não** estão na lista:
resolvem contra o scope como dado comum.)

Bloqueados em **nós do DOM** (leitura, chamada e escrita):

```
ownerDocument defaultView contentWindow contentDocument
innerHTML outerHTML insertAdjacentHTML setHTMLUnsafe srcdoc cookie
attributes getAttributeNode getAttributeNodeNS setAttributeNode setAttributeNodeNS
```

Mais: escrita em prop `on*` de nó ⇒ bloqueada; atribuição de URL insegura
(mesma regra §11) a `href`, `src`, `action`, `formaction`, `data`, `poster`
ou `ping` de um nó ⇒ `SecurityError`; `Object.assign` com alvo Node ⇒ `SecurityError`; nenhum valor lido/retornado pode ser
`Window`, `Document`, `globalThis` ou `Function`.

## 13. Magic variables

| Nome | Valor | Onde |
|---|---|---|
| `$root` | elemento `[x-data]` do componente | qualquer expressão do componente |
| `$ref.nome` | elemento marcado `x-ref="nome"` | idem (em loops: os do `$root`) |
| `$emit(nome, detalhe)` | dispara `CustomEvent` (bubbles) no `$root` | idem |
| `$i`, `$index` | índice do item | dentro de `x-for` (`undefined` fora) |
| `alias.$i`, `alias.$index` | idem, via proxy do item-objeto | idem |
| índice nomeado | índice do item | quando declarado (§9) |
| `$this` | `{ index, dom, data, parent }` | dentro de `x-for` (`null` fora) |
| `event` | o evento DOM | **só** em `x-on` |

`$this.data` é o item (proxy, se objeto); `$this.parent` é o `$this` do loop
pai (encadeia em loops aninhados); `$this.index` equivale a `$i`.
**Quirk congelado:** `$this.dom` (nó raiz do item) só é preenchido para itens
novos ou movidos — item reutilizado sem mudança o vê como `null`.

## 14. Erros

Falha de expressão nunca quebra o render: `onError` recebe
`{ type, message, timestamp, ...contexto }` (`console.error` se `onError`
for `null`). `SecurityError` ⇒ sempre `security-blocked`; o resto usa o tipo
do contexto: `x-bind-eval`, `x-if-eval`, `x-tpl-missing`, `x-on-unsafe` (bind recusado ou
runtime), `x-for-syntax`, `model-path`. Exceção: `{…}` que não parseia é
preservado em silêncio (§11), sem erro.

## 15. Exemplos

| Expressão | Vale? |
|---|---|
| `total * (1 - desc)` | ✅ |
| `a?.b ?? 'x'` | ✅ |
| `n++; total += n` | ✅ (faz sentido em `x-on`) |
| `saldo = saldo - v; total = total + v` | ✅ (vale a última) |
| `-2 ** 2` | ✅ ⇒ `4` (unário à esquerda de `**` é permitido) |
| `a && b \|\| c ?? d` | ✅ (mistura sem parênteses é permitida) |
| `1 + 2; 3` em `x-bind` | ✅ ⇒ `3` |
| `a, b` | ❌ sem operador vírgula |
| `x => x + 1` | ❌ sem arrows (callbacks impossíveis) |
| `` `a${b}` `` | ❌ sem template literals |
| `0x1F`, `1.` | ❌ número inválido |
| `{x}`, `[1,]`, `[1,,2]` | ❌ (shorthand / vírgula final / buraco) |
| `f()()` | ❌ `SecurityError` (callee inválido) |
| `a.constructor`, `__proto__`, `fetch(...)` | ❌ `SecurityError` |
| `item in lista`, `item, k in lista` | ✅ |
| `item of lista` | ❌ só `in` |
| `x-model="a[b].c"` | ❌ colchete não-numérico não é caminho |
| `x-tpl="card"` dentro de `x-for` | ✅ (herda alias/índice do item) |

## 16. `x-tpl` — partial de `<template>`

`x-tpl="id"` (o `#` inicial é opcional) clona o `innerHTML` de
`<template id="id">` para dentro do host e renderiza com o scope atual:
dentro de `x-for`, o conteúdo enxerga o alias do item, o índice (`$i`,
`$index`, `alias.$i`) e `$this`. O valor é um id literal, não expressão.

- Texto cru com `{…}` dentro do partial interpola (§11) — fora de `x-tpl`,
  texto cru continua intacto; use `x-bind`.
- Diretivas no conteúdo (`x-bind`, `x-if`, `x-for`, `x-on`, `x-model`,
  `x-tpl` aninhado) funcionam com o mesmo scope.
- O HTML é copiado no 1º render (como o cache do `x-for`); edições
  posteriores no `<template>` não refletem.
- `x-tpl` e `x-for` no mesmo nó não combinam: `x-for` vence.
- Falhas (id vazio, `<template>` ausente, ciclo A→B→A) reportam
  `x-tpl-missing` via `onError`, sem quebrar irmãos.
