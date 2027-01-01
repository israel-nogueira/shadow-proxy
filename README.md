<p align="center">
    <img src="https://raw.githubusercontent.com/israel-nogueira/shadow-proxy/refs/heads/no-reflow/assets/img/avatar.png" width="650"/>
</p>

<p align="center">
    <img src="https://img.shields.io/badge/version-2.10.0-7c3aed?style=flat-square" />
    <a href="https://www.npmjs.com/package/shadow-proxy"><img src="https://img.shields.io/npm/v/shadow-proxy?style=flat-square" /></a>
    <img src="https://img.shields.io/badge/zero%20dependencies-✓-22c55e?style=flat-square" />
    <img src="https://img.shields.io/badge/no%20build%20tools-✓-06b6d4?style=flat-square" />
    <img src="https://img.shields.io/badge/CSP%20safe-✓-22c55e?style=flat-square" />
    <img src="https://img.shields.io/badge/no%20eval-✓-22c55e?style=flat-square" />
    <img src="https://img.shields.io/badge/191%20tests-passing-22c55e?style=flat-square" />
    <img src="https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square" />
</p>

# Sua página HTML, reativa em 60 segundos.

Sem build. Sem framework pra aprender. Um `<script>`, dois atributos, pronto:

```html
<script src="https://cdn.jsdelivr.net/gh/israel-nogueira/shadow-proxy@v2.10.0/shadow-proxy.min.js"></script>

<div x-data="app">
    <p>Cliques: <b x-bind="n"></b></p>
    <button x-on:click="n++">+1</button>
</div>

<script>
    shadowProxy.initProxy();
    shadowProxy.template.app.n = 0;
</script>
```

Funcionou? É só isso. O resto desta página é detalhe: diretivas, API, erros.

> ✅ Se você já sabe HTML, já sabe shadow-proxy. **15 minutos e você está em produção.**
>
> 🤖 **Vibecoding?** Manda a IA ler [`llms.txt`](./llms.txt) — índice feito pra agentes, com tudo linkado.

---

## Como funciona na prática

Você coloca atributos no HTML e popula os dados via JavaScript. O DOM se atualiza sozinho.

```html
<div x-data="produto">
    <h1 x-bind="nome"></h1>
    <p x-bind="Preço: R$ {preco}"></p>
    <p x-if="ativo">Em estoque ✅</p>
    <p x-if="!ativo">Fora de estoque ❌</p>
</div>

<script>
    shadowProxy.initProxy();
    shadowProxy.template.produto.nome  = "Coxinha Supreme";
    shadowProxy.template.produto.preco = 9.90;
    shadowProxy.template.produto.ativo = true;
</script>
```

É isso. Sem componentes. Sem estado gerenciado. Sem lifecycles obrigatórios. Você escreve HTML normal e diz quais partes são reativas.

---

## Listas que se atualizam sozinhas

```html
<div x-data="pedido">
    <div x-for="item in itens">
        <strong x-bind="{item.nome}"></strong>
        <span x-bind="R$ {item.preco}"></span>
        <button x-on:click="remover($i)">✕</button>
    </div>
</div>

<script>
    shadowProxy.initProxy();

    // Carrega de uma API — lista começa vazia, sem problema
    fetch('/api/itens')
        .then(r => r.json())
        .then(data => {
            shadowProxy.template.pedido.itens = data; // atualiza sozinho
        });

    shadowProxy.template.pedido.remover = function(idx) {
        shadowProxy.template.pedido.itens.splice(idx, 1); // remove e re-renderiza
    };
</script>
```

Adicionar item? `lista.push(...)`. Remover? `lista.splice(...)`. Atualizar um item? `lista[2].nome = 'novo'`. **O DOM segue sozinho.**

---

## Formulários com two-way binding

```html
<input type="text"     x-model="produto.nome">
<input type="checkbox" x-model="produto.ativo">
<select x-model="produto.categoria">
    <option value="a">Categoria A</option>
    <option value="b">Categoria B</option>
</select>

<div x-data="produto">
    <h2 x-bind="nome"></h2>
    <p x-if="ativo">Produto ativo</p>
</div>

<script>
    shadowProxy.initProxy(); // x-model já é inicializado automaticamente, nenhuma chamada extra

    shadowProxy.template.produto.nome      = "Coxinha";
    shadowProxy.template.produto.ativo     = true;
    shadowProxy.template.produto.categoria = "a";
</script>
```

O input atualiza o shadowProxy. O shadowProxy atualiza o DOM. Funciona nos dois sentidos, sem código extra.

---

## Partials com x-tpl

```html
<template id="aviso-preco">
    O valor de R$ {preco} está muito caro, não acha?<br>
</template>

<div x-data="produto">
    <h1 x-bind="nome"></h1>
    <div x-tpl="aviso-preco"></div>
</div>

<script>
    shadowProxy.initProxy();
    shadowProxy.template.produto.nome  = "Coxinha Supreme";
    shadowProxy.template.produto.preco = 9.90;
</script>
```

O conteúdo do `<template>` é clonado para dentro do `x-tpl` e renderizado com o scope atual. Texto com `{...}` interpola direto, e diretivas dentro do partial funcionam normalmente.

Dentro de um `x-for`, cada partial enxerga o item da sua posição — alias, índice e `$this`:

```html
<template id="linha-item">
    <div><strong>{item.nome}</strong> — R$ {item.preco} <em>(posição {$i})</em></div>
</template>

<div x-data="pedido">
    <div x-for="item in itens">
        <div x-tpl="linha-item"></div>
    </div>
</div>

<script>
    shadowProxy.initProxy();
    shadowProxy.template.pedido.itens = [
        { nome: "Coxinha", preco: 9.90 },
        { nome: "Pastel",  preco: 12.50 },
    ];
</script>
```

---

## Funciona em qualquer projeto

PHP, HTML puro, WordPress, Laravel — **o que você já usa hoje**. Sem mudar nada na sua stack. Sem reescrever o projeto.

```html
<!-- Em qualquer página PHP -->
<script src="./assets/js/shadow-proxy.js"></script>
```

Ou via npm se preferir ([página do pacote](https://www.npmjs.com/package/shadow-proxy)):
```bash
npm install shadow-proxy
```

---

## Por que não Alpine, Vue ou React?

| | shadow-proxy | Alpine.js | Vue.js | React |
|---|---|---|---|---|
| Tamanho (gzip) | **~12.7KB** | ~13.5KB | ~34KB | ~45KB |
| Curva de aprendizado | **15 min** | 1 hora | 2 dias | 1 semana |
| Build tools necessário | ❌ | ❌ | ❌ | ✅ |
| Funciona em PHP puro | ✅ | ✅ | ⚠️ | ❌ |
| Two-way binding | ✅ | ✅ | ✅ | ❌ |
| CSP `unsafe-eval` | ❌ Não precisa | ✅ Precisa | ✅ Precisa | ✅ Precisa |

> **Sintaxe nível Alpine, reatividade nível Vue, zero build.** Um reactive micro-framework: reatividade granular por propriedade, sem componentização, roteamento ou build impostos.

---

## Exemplo completo — do zero ao reativo

```html
<input type="text" x-model="pedido.cliente" placeholder="Nome do cliente">

<div x-data="pedido">
    <h2 x-bind="cliente"></h2>
    <p x-if="!carregado">Carregando itens...</p>
    <p x-if="confirmado">✅ Pedido confirmado</p>

    <div x-for="item, k in itens" x-key="item.id">
        <strong x-bind="{item.nome}"></strong>
        <span x-bind="Qtd: {item.qty}"></span>
        <button x-on:click="remover(k)">✕</button>
    </div>
</div>

<script>
    shadowProxy.initProxy();

    shadowProxy.template.pedido.cliente    = "João Silva";
    shadowProxy.template.pedido.confirmado = true;
    shadowProxy.template.pedido.carregado  = false;
    shadowProxy.template.pedido.itens      = [];

    fetch('/api/itens-pedido')
        .then(r => r.json())
        .then(data => {
            shadowProxy.template.pedido.itens    = data;
            shadowProxy.template.pedido.carregado = true;
        });

    shadowProxy.template.pedido.remover = function(idx) {
        shadowProxy.template.pedido.itens.splice(idx, 1);
    };
</script>
```

---

## Instalação

**Via CDN — copie e cole, pronto:**
```html
<script src="https://cdn.jsdelivr.net/gh/israel-nogueira/shadow-proxy@v2.10.0/shadow-proxy.min.js"></script>
```

**Via arquivo local:**
```html
<script src="./assets/js/shadow-proxy.js"></script>
```

**Via npm:**
```bash
npm install shadow-proxy
```
```html
<script src="./node_modules/shadow-proxy/shadow-proxy.js"></script>
```

📦 [shadow-proxy no npm](https://www.npmjs.com/package/shadow-proxy)

> ℹ️ A lib é um script clássico (global `shadowProxy`), não um módulo ESM/CJS — carregue sempre via `<script>`, mesmo quando instalada por npm.

---

## Diretivas — o que você pode usar no HTML

| Diretiva | O que faz |
|---|---|
| `x-data="chave"` | Marca o container reativo |
| `x-bind="expr"` | Mostra um valor que atualiza sozinho |
| `x-if="expr"` | Mostra/oculta com base em uma condição |
| `x-for="item in lista"` | Loop que se atualiza quando a lista muda |
| `x-for="item, k in lista"` | Loop com índice |
| `x-for="item in lista as k"` | Loop com índice (sintaxe alternativa) |
| `x-key="item.id"` | Otimiza o loop reutilizando nós DOM |
| `x-static` | Filho de `x-for` fora do template (ex: `<option value="">` fixo) |
| `x-tpl="id"` | Clona `<template id="...">` com o scope atual (partial estilo Mustache) |
| `x-model="caminho"` | Two-way binding com inputs |
| `x-on:click="expr"` | Event listener declarativo (qualquer evento) |
| `x-ref="nome"` | Referência ao elemento via `$ref.nome` |
| `x-cloak` | Escondido até o 1º render (anti-flicker) |

---

## API JavaScript

```javascript
shadowProxy.initProxy();          // inicializa — chame após o DOM carregar (dados escritos antes são adotados)
                                   // já ativa x-model automaticamente, sem chamada extra

shadowProxy.template.key.prop = valor;   // atualiza e re-renderiza sozinho
shadowProxy.template.key.lista.push({}); // push/splice/sort — tudo reativo
shadowProxy.template.contador = 5;       // top-level aceita primitivos (com watchers, sem render)

shadowProxy.destroy('key');       // limpa um componente (útil com fetch)
shadowProxy.destroy();            // limpa tudo (troca de página em SPA)

shadowProxy.refreshTemplates();   // re-lê templates x-for após trocar innerHTML manualmente
shadowProxy.refreshTemplates(el); // mesma coisa, limitada à subárvore de el

shadowProxy.on('key.prop', (novo, velho) => {}); // observa qualquer mudança

shadowProxy.bindEvents(el); // re-registra x-on após injetar HTML dinâmico

shadowProxy.version; // '2.10.0' — string de versão da instância carregada

shadowProxy.onError = function(err) { console.error(err); }; // captura erros
```

> ℹ️ `x-on` só escreve em props que já existem no store — alvo desconhecido vira erro `x-on-unsafe` via `onError`, sem criação implícita. Carregar o `<script>` duas vezes reutiliza a mesma instância, sem resetar o store.

> ℹ️ `shadowProxy.initModels()` continua disponível e só precisa ser chamado manualmente para **reprocessar** `x-model` após injetar novo HTML dinâmico no DOM (ex: fetch trocando parte da página). No boot inicial, `initProxy()` já cuida disso sozinho.

---

## Magic Variables

Disponíveis em qualquer expressão dentro do escopo (`x-bind`, `x-if`, `x-on`); as de loop, só dentro de `x-for`; `event`, só em `x-on`.

| Variável | O que é |
|---|---|
| `$root` | O elemento `x-data` do componente |
| `$this.data` | Objeto de dados do item atual |
| `$ref.nome` | Elemento marcado com `x-ref` |
| `$emit('evento', dados)` | Dispara um CustomEvent no `$root` |
| `$i` / `$index` / `item.$i` | Índice do item no loop |
| `$this.index` | Índice do item atual |
| `$this.dom` | Elemento DOM do item atual (só novo/movido; `null` se reutilizado) |
| `$this.parent` | `$this` do loop pai |
| `event` | Evento DOM nativo |

---

## Lifecycle Hooks

```javascript
shadowProxy.template.produto.$beforeRender = function(el) { /* antes de renderizar */ };
shadowProxy.template.produto.$afterRender  = function(el) { /* após renderizar */ };
shadowProxy.template.produto.$beforeDestroy = function(el) { /* antes de destruir */ };
shadowProxy.template.produto.$afterDestroy  = function(el) { /* após destruir */ };
```

---

## Watchers

```javascript
const unsub = shadowProxy.on('produto.preco', (novo, velho) => {
    console.log(`preço: ${velho} → ${novo}`);
});

unsub(); // para de observar
```

---

## Destroy — objeto limpo, sem vazamentos

```javascript

    // PÁGINA A — detalhe de PRODUTO
    shadowProxy.template.detalhe.nome    = "Coxinha";
    shadowProxy.template.detalhe.ativo   = true;
    shadowProxy.template.detalhe.remover = function() { apagarProduto(id); };

    // usuário navega (fetch troca o #app inteiro)
    shadowProxy.destroy('detalhe');   // ← aqui: zera _store['detalhe'] antes da página B usar a key

    // PÁGINA B — detalhe de USUÁRIO (mesma key "detalhe")
    document.querySelector('#app').innerHTML = htmlPaginaB;
    shadowProxy.initProxy();
    shadowProxy.template.detalhe.nome = "João Silva";
    // agora "ativo" e "remover" não existem mais — objeto limpo, sem vazamento

```
---

## Para quem usa fetch ou SPA

```javascript

     //carrega todos os produtos de uma lista
    const dataAll = await fetch(`/api/products/all`).then(r => r.json());
    shadowProxy.template.products = dataAll;


    async function atualizarProduto(id) {
        // criamos o listner
        shadowProxy.on(`products.${id}.preco`, (novo, velho) => {
            console.log(`preço mudou: ${velho} → ${novo}`);
        });

        // importamos os dados do produto
        const dataProd = await fetch(`/api/produto/${id}`).then(r => r.json());
        shadowProxy.template.products[id] = dataProd;
    }
    atualizarProduto(34); // 1º watcher em products.34.preco
    atualizarProduto(34); // usuário reabre o mesmo produto → 2º watcher empilhado no MESMO path

```

---

## Funções no escopo

```javascript
shadowProxy.template.lista.remover = function(idx) {
    shadowProxy.template.lista.itens.splice(idx, 1);
};
```

```html
<button x-on:click="remover(k)">✕</button>
```

---

## Browser support

Chrome 64+, Firefox 78+, Safari 11.1+, Edge 79+, Opera 51+ (mínimo ditado pelos escapes Unicode `\p{L}` do tokenizer). Sem polyfills. Sem transpilação. CI roda a suíte em Chromium (gate) + Firefox e WebKit (Playwright) a cada push.

> ℹ️ Em browsers sem `structuredClone` (anteriores a Chrome 98 / Firefox 94 / Safari 15.4), o `oldVal` entregue aos watchers de objetos aninhados é uma cópia rasa.

---

## 🛡️ Segurança — CSP-safe, zero eval

> Desde a **v2.7.2** — Motor de avaliação reescrito com parser AST + interpreter próprio. Zero `eval` / `new Function`.

A maioria das libs reativas avalia expressões com `eval()` ou `new Function()` — o que exige `unsafe-eval` no CSP e abre brechas de segurança.

shadow-proxy usa um **parser AST + interpreter próprio**. Toda expressão passa por tokenização, parsing e interpretação — sem executar código arbitrário.

Bloqueado por design: `constructor`, `prototype`, `__proto__`, `eval`, `Function`, `fetch`, `window`, `document`, `setTimeout`, `setInterval`, `import`, `require` e muitos outros — independente de como o nome chegue ao interpreter (string literal, concatenação, variável, `String.fromCharCode`...).

Compatível com CSP estrito:
```http
Content-Security-Policy: script-src 'self' 'nonce-...'
```

---

## ⚡ Performance — números reais, DOM real, Chromium

| Operação | Tempo |
|---|---|
| Render inicial — 500 itens | < 300ms |
| Render inicial — 1.000 itens | < 500ms |
| Render inicial — 5.000 itens | < 1.500ms |
| Update em 1 item (lista de 5.000) | < 16ms |
| Limpar lista de 5.000 itens | < 500ms |
| 3 listas × 200 itens simultâneos | < 300ms |

Update pontual toca **exatamente 1 nó DOM**, independente do tamanho da lista.

---

## 🧪 191 testes, todos passando

Reatividade, segurança, edge cases, race conditions, memory leaks — rodando em Chromium real, sem mocks de DOM.

```
📊 RESULTADO: 191/191 passaram | 0 falharam
```

---

## Como funciona internamente

shadow-proxy usa **reatividade declarativa baseada em Proxy Recursivo** com dependency tracking granular por nó via `WeakMap`. Quando um valor muda, apenas os nós que dependem daquela propriedade são atualizados — sem virtual DOM, sem dirty checking, sem re-renders desnecessários.

Múltiplas mudanças no mesmo tick são agrupadas em um único render via microtask (`Promise.resolve()`).

### Pipeline de segurança

```
Expressão string
      ↓
  Tokenizer    → bloqueia chars inválidos
      ↓
  Parser AST   → bloqueia arrow fn, import, construções proibidas
      ↓
  Interpreter  → valida cada acesso a propriedade em runtime
      ↓
  Resultado
```

Cache LRU de 500 entradas garante que expressões repetidas não são re-parseadas.

### Pipeline de reatividade

```
shadowProxy.template.produto.nome = 'x'
      ↓
  set trap       → detecta mudança
      ↓
  _trigger       → agenda effects dependentes via microtask (fallback: _scheduleApply
                    dispara o cascade completo só se ninguém tratou granularmente)
      ↓
  _scheduleFlush → batching: agrupa todos os effects do tick
      ↓
  effect.run()   → atualiza só os nós afetados
```

---

## Tipos de erro (`shadowProxy.onError`)

| Tipo | Origem |
|---|---|
| `x-for-syntax` | Sintaxe inválida no `x-for` |
| `x-on-unsafe` | Expressão bloqueada em `x-on` |
| `x-bind-eval` | Falha em `x-bind` |
| `x-if-eval` | Falha em `x-if` |
| `x-tpl-missing` | Template do `x-tpl` ausente, sem id ou com ciclo |
| `render-error` | Loop de reatividade detectado (trava em ~101 ciclos; DOM pode ficar 1 passo atrás até o próximo update) |
| `model-path` | Caminho inválido em `x-model` |
| `lifecycle-error` | Exceção em hook de lifecycle |
| `watcher-error` | Exceção em `shadowProxy.on()` |
| `proxy-target` | Elemento `[x-data]` não encontrado |
| `security-blocked` | Acesso a propriedade bloqueada em runtime |

---

## Documentação

- [llms.txt](./llms.txt) — 🤖 índice feito para IAs e agentes de código (comece aqui se você não é humano).
- [GRAMMAR.md](./GRAMMAR.md) — contrato congelado da linguagem de expressões (sintaxe, precedência, bloqueios, magic variables, erros).
- [RELEASING.md](./RELEASING.md) — disciplina de versão (semver, CHANGELOG, checklist de release).
- [CHANGELOG.md](./CHANGELOG.md) — histórico de versões.

---

## Licença

MIT © [Israel Nogueira](https://github.com/israel-nogueira)