# TODO — shadow-proxy.js

Todos os itens abertos após a v2.8.0 foram resolvidos na v2.9.0. Nada pendente.

## ✅ Resolvidos na v2.9.0

- [x] **`structuredClone` sem fallback profundo** (`_snapshotAncestors`)
  Novo `_deepClone()` recursivo com proteção de ciclo (clona `Date`/`RegExp`, resto por referência).

- [x] **`x-on` cria props novas com qualquer nome**
  Criação implícita proibida: alvo desconhecido vira erro `x-on-unsafe` via `onError`; identificador ainda inexistente fica pendente e binda via retry quando a prop aparece.

- [x] **Dois pipelines de flush desincronizados**
  `_scheduleFlush` + `_scheduleApply` unificados num pump único por microtask, em ordem determinística (`$beforeRender` → effects → bindings/`$afterRender` → sync de models).

- [x] **Estado singleton em nível de módulo**
  Segundo `<script>` da lib no mesmo documento reutiliza a instância existente (sem resetar o store, sem binds duplicados).

- [x] **Cache de template do `x-for` travado no primeiro `innerHTML`**
  Nova API pública `shadowProxy.refreshTemplates([root])`: marca dirty e re-cacheia no próximo render quando o DOM mudou; inofensiva quando não mudou. Nós removidos têm effects/listeners destruídos (sem zumbis).

---

*Documento de trabalho — atualizar conforme novos itens apareçam.*
