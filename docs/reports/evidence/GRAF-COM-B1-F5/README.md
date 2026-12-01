# GRAF-COM-B1-F5 — evidências versionadas

Fase **F5** (preview + snapshot + persistência dos hashes + `drift`) da SPEC
`GRAF-COM-B1-ARQ-02` (R5). Este diretório guarda o que precisa sobreviver ao
commit; os `*.log` brutos ficam ao lado, mas são **ignorados pelo `.gitignore`
(linha 62, `*.log`)** — por isso o conteúdo relevante é transcrito aqui.

| Arquivo | Conteúdo |
| --- | --- |
| `f5-sha256.txt` | SHA-256 dos 9 arquivos tocados, no estado final |
| `f5-lint.md` | `php -l` nos 9 arquivos PHP |
| `f5-testes-direcionados.md` | testes direcionados (`ItemCostPreviewTest` + `ItemCostSnapshotTest`) |
| `f5-regressao.md` | regressão dirigida (F1/F3/F4 + fichas técnicas) |
| `f5-suites-resumo.md` | suíte oficial completa (`run-suites.sh suites`) |
| `f5-controles-negativos.md` | NC-1…NC-4: mutação, falha observada e restauração provada |
