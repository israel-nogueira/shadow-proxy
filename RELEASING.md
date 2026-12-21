# Release — shadow-proxy

Regras de versionamento (semver estrito) e checklist de publicação.
A lib está em modo manutenção: nada aqui autoriza features novas.

## O que entra em cada versão

- **Patch (2.9.x)** — correção de bug sem mudar contrato observável:
  mesmo HTML + mesmos dados ⇒ mesmo DOM. Ex.: crash em edge case,
  leak, erro de mensagem, fix de segurança que só fecha buraco.
- **Minor (2.x.0)** — soma compatível: nova diretiva/atributo, nova API JS,
  novo hook, suporte a mais um navegador. Nada existente muda de sentido.
- **Major (x.0.0)** — quebra: remover/renomear diretiva ou API, mudar
  semântica de `x-*`, subir navegadores mínimos, mudar formato de erro
  documentado.

Na dúvida entre patch e minor, escolha minor. Breaking acidental é bug:
corrige em patch revertendo o comportamento, nunca "documentando a quebra".

## CHANGELOG

Toda mudança visível ao usuário (correção, comportamento, API, segurança,
navegadores, tamanho) ganha entrada no `CHANGELOG.md` no mesmo commit,
sob `## [Unreleased]` (crie a seção no topo se não existir). No release,
renomeie para `## [X.Y.Z]` e revise a redação. Commits sem entrada de
CHANGELOG são refatoração interna, teste, docs ou build.

## Checklist de release

1. Versão alinhada em todos os lugares (mesmo número, sem exceção):
   `package.json`, cabeçalho + campo `version` de `shadow-proxy.js`,
   badge do `README.md`, `index.html`, `play-ground.html`, subtítulo do
   `test-suit.html`.
2. `CHANGELOG.md`: seção da versão revisada, sem `[Unreleased]` pendente.
3. Rebuild a partir do fonte (nunca edite o bundle à mão):
   `terser shadow-proxy.js -c -m --comments false -o shadow-proxy.min.js`
   e regenere o `.gz`. Confira o tamanho gzip real e atualize o README
   se o claim divergir.
4. Portões verdes, nesta ordem:
   - `npm test` → 186/186 no fonte **e** no minificado;
   - `npm run test:matrix` (firefox + webkit) verde no CI;
   - nenhum `console.error` inesperado além dos que a suíte provoca.
5. Commit `chore(release): vX.Y.Z`, tag `vX.Y.Z`, push com tags.
6. `npm publish` (o workflow publica pela tag; o `update.bat` local pede
   o token via prompt — nunca commite token).
7. Pós-publicação: confira versão + arquivos no npm e o ping do jsDelivr
   (`https://data.jsdelivr.com/v1/packages/npm/shadow-proxy`).

## Emergência (CVE / regressão grave)

Patch fora de banda segue o mesmo checklist, sem pular o passo 4.
Se o CI estiver vermelho por motivo externo, registre o motivo no
commit e rode `npm test` + `test:matrix` localmente antes de publicar.
