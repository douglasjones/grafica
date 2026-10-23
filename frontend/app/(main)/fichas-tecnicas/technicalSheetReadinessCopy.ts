/**
 * GRAF-BASE-04.C1.A01 (risco A-01 do relatório 04.C1) — vocabulário único da
 * aptidão.
 *
 * `TechnicalSheetReadinessService` (04.B §4.6 / R-16) responde apenas aptidão
 * **estrutural**: confirma que os dados declarados bastam para calcular. Ele não
 * avalia `reference_cost` do material nem `hourly_cost` do recurso — essa
 * segunda condição pertence ao motor de custo (04.C1, D-2) e só é devolvida no
 * 422 de `GET /technical-sheets/{id}/versions/{version}/cost`.
 *
 * Por isso a interface não anuncia mais "pronto para cálculo": ela diz que a
 * estrutura está apta e o painel de custo declara a condição de custo. Nenhuma
 * regra é recalculada aqui — são somente textos compartilhados.
 */

/** Selo da aptidão estrutural (cards com espaço para o rótulo completo). */
export const READINESS_READY_LABEL = 'Estrutura apta';

/** Rótulo curto para células de grid e badges estreitos. */
export const READINESS_READY_SHORT_LABEL = 'Apta';

/** `title` do selo: deixa explícito o que a aptidão não garante. */
export const READINESS_READY_TITLE =
  'Estrutura apta para cálculo — o custo depende do cadastro de custo de cada material e recurso';

/**
 * GRAF-BASE-04.C1.H03 (achado H01-F01) — sufixo do seletor de versões.
 *
 * O seletor monta o texto corrido `v{n} · {situação}` (ex.: `v1 · Ativa`), então
 * o vocabulário de `READINESS_READY_LABEL` entra em minúsculas para não abrir
 * frase no meio do rótulo. O texto continua dizendo apenas **estrutura apta**:
 * `calculation_ready` não avalia custo de cadastro (D-2).
 */
export const READINESS_READY_SELECTOR_SUFFIX = ` · ${READINESS_READY_LABEL.toLowerCase()}`;

/** Situação oposta à aptidão estrutural (pendências do 04.B). */
export const READINESS_PENDING_LABEL = 'Pendente';

/** Escopo da aptidão, exibido no cabeçalho do card (Visão geral e versão). */
export const READINESS_SCOPE_NOTE =
  'Aptidão estrutural derivada pelo backend (R-16): os dados declarados bastam para calcular. '
  + 'Não confere custo de cadastro — material ou recurso com custo zero bloqueia a estimativa (D-2).';

/** Estado vazio do checklist de pendências do 04.B. */
export const READINESS_EMPTY_NOTE =
  'Sem pendências estruturais. O custo estimado ainda depende de todos os materiais e recursos '
  + 'terem custo cadastrado.';

/** Nota fixa do painel de custo: as duas condições da estimativa. */
export const COST_READINESS_GATE_NOTE =
  'A estimativa exige duas condições: estrutura apta e custo cadastrado em todos os materiais e '
  + 'recursos. Custo zero bloqueia o cálculo (D-2).';
