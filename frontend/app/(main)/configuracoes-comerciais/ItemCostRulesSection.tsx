'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  PencilSquareIcon,
  PlusIcon,
  PowerIcon,
} from '@heroicons/react/24/outline';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import IconActionButton from '@/components/ui/IconActionButton';
import {
  COST_RULE_CLOSE_LABEL,
  COST_RULE_CODE_MAX,
  COST_RULE_CONDITIONS,
  COST_RULE_CONSUMPTION_SOURCES,
  COST_RULE_DECIMAL_HINTS,
  COST_RULE_EFFECTS,
  COST_RULE_FORM_STEPS,
  COST_RULE_LIST_COLUMNS,
  COST_RULE_MAINTENANCE_NOTE,
  COST_RULE_MEASURE_FIELDS,
  COST_RULE_NAME_MAX,
  COST_RULE_NOTES_MAX,
  COST_RULE_OPEN_LABEL,
  COST_RULE_PANEL_CLOSED_HINT,
  COST_RULE_PRECEDENCE_MAX,
  COST_RULE_PRECEDENCE_MIN,
  COST_RULE_PRECEDENCE_NOTE,
  COST_RULE_SECTION_PURPOSE,
  COST_RULE_SECTION_TITLE,
  buildCostRulePayload,
  conditionRequiresAttribute,
  conditionUsesBoolean,
  conditionUsesMeasureField,
  conditionUsesOptionSet,
  conditionUsesRange,
  conditionUsesSingleOption,
  costRuleCondition,
  costRuleConditionLabel,
  costRuleConditionSummary,
  costRuleEffect,
  costRuleEffectLabel,
  costRuleEffectSummary,
  costRuleEffectTarget,
  costRuleFormStepOf,
  costRuleFormValues,
  costRuleListSummary,
  costRuleQuantityHint,
  costRuleQuantityLabel,
  costRuleStatusActionLabel,
  costRuleTechnicalLabel,
  describeCostRuleError,
  effectRequiresQuantity,
  effectUsesConsumptionSource,
  effectUsesMaterial,
  effectUsesMinutes,
  effectUsesPrimaryFlag,
  effectUsesResource,
  effectUsesResourceQuantity,
  effectUsesUnit,
  emptyCostRuleFormValues,
  nextCostRulePrecedence,
  sortCostRules,
  type CostRule,
  type CostRuleFieldErrors,
  type CostRuleFormStep,
  type CostRuleFormStepId,
  type CostRuleFormValues,
  type CostRuleLabelResolver,
} from '@/lib/itemCostRule';
import type { ConfigurableItem, ItemConfiguration } from '@/lib/itemConfiguration';
import itemConfigurationService from '@/services/itemConfigurationService';
import {
  technicalSheetService,
  type TechnicalSheetFormOptions,
  type TechnicalSheetMaterialOption,
  type TechnicalSheetResourceOption,
  type TechnicalSheetUnitOption,
  type TechnicalSheetVersion,
} from '@/services/technicalSheetService';

/**
 * SPEC `GRAF-COM-B1-FE-02` — **regras de custo comercial** dentro do workspace
 * de configuração do item (`CB1-E09` listagem, `CB1-E10` escrita e `CB1-E11`
 * estado).
 *
 * Consome as quatro rotas do recurso próprio `/api/v1/commercial/cost-rules`
 * (prefixo e escopo `commercial.cost_rules`, separados de
 * `commercial.configurations`):
 *
 * | Operação | Rota | Permissão |
 * | --- | --- | --- |
 * | listar (`CB1-E09`) | `GET /` | `view` |
 * | criar (`CB1-E10`) | `POST /` | `create` |
 * | editar (`CB1-E10`) | `PUT /{id}` | `update` |
 * | ligar/desligar (`CB1-E11`) | `PATCH /{id}/status` | `update` |
 *
 * Decisões que vêm do contrato e **não** são escolha desta tela:
 *
 * - **sem exclusão**: `DELETE` não existe (`§5.1`); desligar é `PATCH /status`;
 * - `is_active` **não** entra no `POST`/`PUT` (`D-8`) — a regra nasce ativa;
 * - o corpo é sempre **completo** (29 chaves de
 *   `StoreItemCostRuleRequest::ACCEPTED_KEYS`, montadas por
 *   `buildCostRulePayload`) e o `PUT` é substitutivo (`D-3`);
 * - a tela **não** calcula custo nem prévia: o motor (L3) é a autoridade.
 *
 * **Duas lacunas do contrato, tratadas aqui de forma explícita:**
 *
 * 1. o recurso não expõe `GET /permissions`, ao contrário de
 *    `configurations`/`technical-sheets`/`pricing-policies`. Por isso a seção é
 *    **otimista**: as ações aparecem, e o primeiro `403` (na listagem ou na
 *    escrita) converte a seção em leitura com explicação — o servidor continua
 *    sendo a autoridade;
 * 2. etapas, vínculos de material, materiais, recursos e unidades vêm da ficha
 *    técnica fixada (`fichas_tecnicas.view`). Sem esse acesso a **listagem**
 *    continua legível, mas a escrita fica indisponível, porque não há como
 *    escolher alvo nem valores válidos.
 *
 * ## W3 — manutenção secundária (`GRAF-UX-COM-B1-IMP-03`)
 *
 * O fluxo principal da configuração é *informar dados → consultar custo*. As
 * regras já são aplicadas pelo motor, então esta seção passa a se apresentar como
 * **manutenção**:
 *
 * - a área nasce **recolhida** (`#cost-rules-toggle`, `aria-expanded`) e só
 *   carrega listagem/ficha quando aberta — nada de requisição em segundo plano;
 * - abrir, criar, editar e ligar/desligar continuam sendo **ações explícitas**:
 *   abrir a área nunca dispara escrita nem consulta de custo;
 * - a listagem mostra primeiro a **descrição funcional** (nome, quando se aplica,
 *   o que altera) e o **código/precedência** viram metadado do nome;
 * - o cadastro é agrupado em **Identificação / Quando aplicar / O que alterar**
 *   (`COST_RULE_FORM_STEPS`) sem perder campo, validação ou opção do contrato.
 *
 * Nada aqui muda o motor, a precedência ou os efeitos: é apresentação.
 */

/**
 * Cabeçalho de coluna vindo de `COST_RULE_LIST_COLUMNS` — a ordem da listagem
 * fica em um único lugar testável (`node:test`), não espalhada no JSX.
 */
const listColumnHeader = (key: (typeof COST_RULE_LIST_COLUMNS)[number]['key']): string =>
  COST_RULE_LIST_COLUMNS.find((column) => column.key === key)?.header ?? key;

type ItemCostRulesSectionProps = {
  /** Item de `CB1-E02` (características e opções para a condição). */
  item: ConfigurableItem | null;
  /** Configuração aberta: fonte da versão fixada (`D-B1-09`). */
  configuration: ItemConfiguration | null;
  /** Mensagem de sucesso da página (a seção não cria alerta próprio). */
  onNotify?: (message: string) => void;
};

/** Característica/opção já normalizadas — `item.attributes` ou `/options`. */
type AttributeChoice = {
  id: number;
  name: string;
  options: Array<{ id: number; value: string }>;
};

type StageChoice = {
  id: number;
  label: string;
  sequence: number;
};

type MaterialLinkChoice = {
  id: number;
  label: string;
  stageSequence: number;
  stageLabel: string;
};

const stageChoiceLabel = (stage: TechnicalSheetVersion['stages'][number]): string => {
  const activation = stage.operation_name ?? stage.operation_code ?? 'operação';

  return stage.label !== null && stage.label !== ''
    ? `${stage.sequence}. ${stage.label} (${activation})`
    : `${stage.sequence}. ${activation}`;
};

const materialChoiceLabel = (material: { material_name: string | null; material_code: string | null }): string =>
  material.material_name ?? material.material_code ?? 'material';

export default function ItemCostRulesSection({
  item,
  configuration,
  onNotify,
}: ItemCostRulesSectionProps) {
  const catalogItemId = item?.id ?? configuration?.catalog_item?.id ?? null;
  const pinnedSheet = configuration?.technical_sheet ?? item?.technical_sheet ?? null;
  const sheetId = pinnedSheet?.id ?? null;
  const versionId = pinnedSheet?.version_id ?? null;

  const [rules, setRules] = useState<CostRule[]>([]);
  const [isLoadingRules, setIsLoadingRules] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  /** Primeiro `403` de escrita: a seção passa a somente leitura. */
  const [writeDenied, setWriteDenied] = useState(false);

  const [version, setVersion] = useState<TechnicalSheetVersion | null>(null);
  const [sheetOptions, setSheetOptions] = useState<TechnicalSheetFormOptions | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<CostRule | null>(null);
  /**
   * W3: a manutenção nasce **recolhida** e só carrega quando aberta. `hash`
   * igual a `#configuration-cost-rules` (atalho do cabeçalho) abre a área.
   */
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [values, setValues] = useState<CostRuleFormValues>(emptyCostRuleFormValues());
  const [fieldErrors, setFieldErrors] = useState<CostRuleFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  /**
   * Atalho do cabeçalho (`#configuration-cost-rules`) e deep link abrem a área
   * sem tocar em dado; `hashchange` cobre o clique com a tela já montada.
   */
  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#configuration-cost-rules') {
        setIsPanelOpen(true);
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);

    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const notify = useCallback(
    (message: string) => {
      onNotify?.(message);
    },
    [onNotify],
  );

  const loadRules = useCallback(async () => {
    if (catalogItemId === null) {
      setRules([]);

      return;
    }

    setIsLoadingRules(true);
    setListError(null);

    try {
      const listed = await itemConfigurationService.listCostRules({
        catalog_item_id: catalogItemId,
        ...(versionId !== null ? { technical_sheet_version_id: versionId } : {}),
        per_page: 100,
      });

      setRules(sortCostRules(listed.data));
      setAccessDenied(false);
    } catch (error) {
      const info = describeCostRuleError(error, 'Falha ao carregar as regras de custo.');

      setRules([]);

      if (info.isForbidden) {
        setAccessDenied(true);
        setListError(null);

        return;
      }

      setListError(info.message);
    } finally {
      setIsLoadingRules(false);
    }
  }, [catalogItemId, versionId]);

  useEffect(() => {
    if (!isPanelOpen) return;

    void loadRules();
  }, [isPanelOpen, loadRules]);

  /**
   * Dados da ficha técnica fixada: as opções de alvo/valor da regra **e** os
   * rótulos das frases de condição/efeito. Falhar aqui não derruba a listagem —
   * só a escrita, que precisa de alvo válido (§5.6.6).
   */
  const loadContext = useCallback(async () => {
    if (sheetId === null || versionId === null) {
      setVersion(null);
      setSheetOptions(null);
      setContextError(null);

      return;
    }

    setIsLoadingContext(true);
    setContextError(null);

    try {
      const [loadedVersion, options] = await Promise.all([
        technicalSheetService.findVersion(sheetId, versionId),
        technicalSheetService.options(catalogItemId),
      ]);

      setVersion(loadedVersion);
      setSheetOptions(options);
    } catch (error) {
      const info = describeCostRuleError(error, 'Falha ao carregar a ficha técnica desta versão.');

      setVersion(null);
      setSheetOptions(null);
      setContextError(
        info.isForbidden
          ? 'Seu perfil não tem acesso aos dados da ficha técnica desta versão (fichas_tecnicas.view). A listagem continua disponível; criar e alterar regras exige os alvos e valores da ficha.'
          : info.message,
      );
    } finally {
      setIsLoadingContext(false);
    }
  }, [catalogItemId, sheetId, versionId]);

  useEffect(() => {
    if (!isPanelOpen) return;

    void loadContext();
  }, [isPanelOpen, loadContext]);

  const stages = version?.stages ?? [];
  const materials = sheetOptions?.materials ?? [];
  const resources = sheetOptions?.resources ?? [];
  const units = sheetOptions?.units ?? [];

  const attributes = useMemo<AttributeChoice[]>(() => {
    const source = item?.attributes?.length ? item.attributes : sheetOptions?.attributes ?? [];

    return source.map((attribute) => ({
      id: attribute.id,
      name: attribute.name,
      options: attribute.options.map((option) => ({ id: option.id, value: option.value })),
    }));
  }, [item, sheetOptions]);

  const stageChoices = useMemo<StageChoice[]>(
    () =>
      stages.map((stage) => ({
        id: stage.id,
        sequence: stage.sequence,
        label: stageChoiceLabel(stage),
      })),
    [stages],
  );

  const materialLinkChoices = useMemo<MaterialLinkChoice[]>(
    () =>
      stages.flatMap((stage) =>
        stage.materials.map((material) => ({
          id: material.id,
          label: materialChoiceLabel(material),
          stageSequence: stage.sequence,
          stageLabel: stageChoiceLabel(stage),
        })),
      ),
    [stages],
  );

  const resolver = useMemo<CostRuleLabelResolver>(() => {
    const attributeNames = new Map<number, string>();
    const optionLabels = new Map<number, string>();

    attributes.forEach((attribute) => {
      attributeNames.set(attribute.id, attribute.name);
      attribute.options.forEach((option) => optionLabels.set(option.id, option.value));
    });

    const stageNames = new Map<number, string>();
    const linkLabels = new Map<number, string>();

    stages.forEach((stage) => {
      stageNames.set(stage.id, stageChoiceLabel(stage));
      stage.materials.forEach((material) =>
        linkLabels.set(material.id, `${materialChoiceLabel(material)} (etapa ${stage.sequence})`),
      );
    });

    const materialNames = new Map<number, string>();
    materials.forEach((material) => materialNames.set(material.id, material.name));

    const resourceNames = new Map<number, string>();
    resources.forEach((resource) => resourceNames.set(resource.id, resource.name));

    return {
      attributeName: (id) => attributeNames.get(id) ?? null,
      optionLabel: (id) => optionLabels.get(id) ?? null,
      stageName: (id) => stageNames.get(id) ?? null,
      materialLinkLabel: (id) => linkLabels.get(id) ?? null,
      materialName: (id) => materialNames.get(id) ?? null,
      resourceName: (id) => resourceNames.get(id) ?? null,
      unitLabel: (value) => units.find((unit) => unit.code === value)?.label ?? null,
    };
  }, [attributes, materials, resources, stages, units]);

  const contextReady = version !== null;
  const canWrite = !accessDenied && !writeDenied && contextReady && versionId !== null;

  const clearFieldError = (key: string) => {
    setFieldErrors((current) => {
      if (current[key] === undefined) return current;

      const next = { ...current };
      delete next[key];

      return next;
    });
  };

  const patchValues = (patch: Partial<CostRuleFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    Object.keys(patch).forEach(clearFieldError);
  };

  /**
   * Trocar a condição **limpa** o que deixa de ser enviado: a tela só mostra o
   * que o corpo vai levar, e `buildCostRulePayload` anula o resto. Sem isso, um
   * valor de outra condição poderia reaparecer como se ainda valesse.
   */
  const changeCondition = (next: string) => {
    setValues((current) => ({
      ...current,
      condition_type: next,
      catalog_item_attribute_id: conditionRequiresAttribute(next)
        ? current.catalog_item_attribute_id
        : '',
      compare_option_id: conditionUsesSingleOption(next) ? current.compare_option_id : '',
      option_ids: conditionUsesOptionSet(next) ? current.option_ids : [],
      compare_number_min: conditionUsesRange(next) ? current.compare_number_min : '',
      compare_number_max: conditionUsesRange(next) ? current.compare_number_max : '',
      compare_boolean: conditionUsesBoolean(next) ? current.compare_boolean : '',
      measure_field: conditionUsesMeasureField(next) ? current.measure_field : '',
    }));
    setFieldErrors((current) => {
      const next: CostRuleFieldErrors = { ...current };
      ['catalog_item_attribute_id', 'compare_option_id', 'option_ids', 'compare_number_min',
        'compare_number_max', 'compare_boolean', 'measure_field'].forEach((key) => delete next[key]);

      return next;
    });
  };

  /** Mesma ideia do lado do efeito: o alvo é decidido pelo `effect_type`. */
  const changeEffect = (next: string) => {
    const target = costRuleEffectTarget(next);

    setValues((current) => ({
      ...current,
      effect_type: next,
      target_stage_id: target === 'stage' ? current.target_stage_id : '',
      target_material_link_id: target === 'material_link' ? current.target_material_link_id : '',
      value_material_id: effectUsesMaterial(next) ? current.value_material_id : '',
      value_resource_id: effectUsesResource(next) ? current.value_resource_id : '',
      consumption_source: effectUsesConsumptionSource(next) ? current.consumption_source : '',
      value_quantity: effectRequiresQuantity(next) ? current.value_quantity : '',
      value_unit: effectUsesUnit(next) ? current.value_unit : '',
      value_minutes: effectUsesMinutes(next) ? current.value_minutes : '',
      quantity: effectUsesResourceQuantity(next) ? current.quantity : '',
      is_primary: effectUsesPrimaryFlag(next) ? current.is_primary : '',
    }));
    setFieldErrors((current) => {
      const next: CostRuleFieldErrors = { ...current };
      ['target_stage_id', 'target_material_link_id', 'value_material_id', 'value_resource_id',
        'consumption_source', 'value_quantity', 'value_unit', 'value_minutes', 'quantity',
        'is_primary'].forEach((key) => delete next[key]);

      return next;
    });
  };

  const openCreateForm = () => {
    setEditingRule(null);
    setValues(emptyCostRuleFormValues(nextCostRulePrecedence(rules)));
    setFieldErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (rule: CostRule) => {
    setEditingRule(rule);
    setValues(costRuleFormValues(rule));
    setFieldErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;

    setIsFormOpen(false);
    setEditingRule(null);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSave = async () => {
    if (catalogItemId === null || versionId === null) {
      setFormError(
        'Esta seção precisa de um item e de uma versão de ficha técnica fixada para gravar a regra.',
      );

      return;
    }

    const built = buildCostRulePayload({
      catalogItemId,
      technicalSheetVersionId: versionId,
      values,
    });

    if (!built.valid) {
      setFieldErrors(built.errors);
      setFormError('Revise os campos destacados antes de salvar.');

      return;
    }

    setIsSaving(true);
    setFormError(null);
    setFieldErrors({});

    try {
      if (editingRule !== null) {
        const saved = await itemConfigurationService.updateCostRule(editingRule.id, built.payload);

        notify(`Regra ${saved.code} atualizada.`);
      } else {
        const created = await itemConfigurationService.createCostRule(built.payload);

        notify(`Regra ${created.code} criada e ativa.`);
      }

      setIsFormOpen(false);
      setEditingRule(null);
      await loadRules();
    } catch (error) {
      const info = describeCostRuleError(error, 'Falha ao salvar a regra de custo.');

      setFieldErrors(info.fieldErrors);
      setFormError(
        info.isForbidden
          ? 'Seu perfil não tem permissão para gravar regras de custo (commercial.cost_rules).'
          : info.message,
      );

      if (info.isForbidden) {
        setWriteDenied(true);
      }
    } finally {
      setIsSaving(false);
    }
  };

  /** `CB1-E11` — só o estado muda; o corpo da regra não é reenviado. */
  const handleToggleStatus = async (rule: CostRule) => {
    setStatusBusyId(rule.id);
    setStatusError(null);

    try {
      const updated = await itemConfigurationService.toggleCostRuleStatus(rule.id, !rule.is_active);

      setRules((current) =>
        sortCostRules(current.map((candidate) => (candidate.id === updated.id ? updated : candidate))),
      );
      notify(
        updated.is_active
          ? `Regra ${updated.code} ativada.`
          : `Regra ${updated.code} inativada.`,
      );
    } catch (error) {
      const info = describeCostRuleError(error, 'Falha ao alterar o estado da regra.');

      setStatusError(info.message);

      if (info.isForbidden) {
        setWriteDenied(true);
      }
    } finally {
      setStatusBusyId(null);
    }
  };

  const columns = useMemo<Array<DataGridColumn<CostRule>>>(() => {
    /**
     * W3: descrição funcional primeiro (`COST_RULE_LIST_COLUMNS`); código e
     * precedência ficam como metadado do nome — visíveis, sem competir com a
     * leitura de quem só quer saber quando a regra vale e o que ela altera.
     */
    const items: Array<DataGridColumn<CostRule>> = [
      {
        key: 'name',
        header: listColumnHeader('name'),
        accessor: (rule) => rule.name,
        render: (rule) => (
          <div className="cost-rule-name-cell">
            <div className="cost-rule-name">{rule.name}</div>
            {rule.notes ? <div className="form-hint">{rule.notes}</div> : null}
            <div className="cost-rule-technical">{costRuleTechnicalLabel(rule)}</div>
          </div>
        ),
      },
      {
        key: 'condition',
        header: listColumnHeader('condition'),
        accessor: (rule) => costRuleConditionLabel(rule.condition_type),
        render: (rule) => (
          <span className="cost-rule-statement">{costRuleConditionSummary(rule, resolver)}</span>
        ),
      },
      {
        key: 'effect',
        header: listColumnHeader('effect'),
        accessor: (rule) => costRuleEffectLabel(rule.effect_type),
        render: (rule) => (
          <span className="cost-rule-statement">{costRuleEffectSummary(rule, resolver)}</span>
        ),
      },
      {
        key: 'status',
        header: listColumnHeader('status'),
        align: 'center',
        width: '110px',
        accessor: (rule) => (rule.is_active ? 'Ativa' : 'Inativa'),
        render: (rule) => (
          <span className={rule.is_active ? 'badge badge-active' : 'badge badge-inactive'}>
            {rule.is_active ? 'Ativa' : 'Inativa'}
          </span>
        ),
      },
      {
        key: 'actions',
        header: listColumnHeader('actions'),
        align: 'right',
        width: '110px',
        render: (rule) => (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <IconActionButton
              tooltip={`Editar a regra ${rule.code}`}
              disabled={!canWrite || isSaving || statusBusyId === rule.id}
              onClick={() => openEditForm(rule)}
            >
              <PencilSquareIcon className="bi" aria-hidden="true" />
            </IconActionButton>

            <IconActionButton
              tooltip={`${costRuleStatusActionLabel(rule.is_active)} a regra ${rule.code}`}
              disabled={!canWrite || isSaving || statusBusyId === rule.id}
              onClick={() => void handleToggleStatus(rule)}
            >
              <PowerIcon className="bi" aria-hidden="true" />
            </IconActionButton>
          </div>
        ),
      },
    ];

    return items;
  }, [canWrite, isSaving, resolver, statusBusyId]);

  return (
    <div className="form-card" id="cost-rules-section">
      <div className="form-card-header">
        <div>
          <h3>{COST_RULE_SECTION_TITLE}</h3>
          <p>{COST_RULE_SECTION_PURPOSE}</p>
          <p className="form-hint" id="cost-rules-maintenance-hint">
            {isPanelOpen ? COST_RULE_PRECEDENCE_NOTE : COST_RULE_PANEL_CLOSED_HINT}
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id="cost-rules-toggle"
            aria-expanded={isPanelOpen}
            aria-controls="cost-rules-panel"
            onClick={() => setIsPanelOpen((current) => !current)}
          >
            {isPanelOpen ? (
              <ChevronDownIcon className="bi" aria-hidden="true" />
            ) : (
              <ChevronRightIcon className="bi" aria-hidden="true" />
            )}
            {isPanelOpen ? COST_RULE_CLOSE_LABEL : COST_RULE_OPEN_LABEL}
          </button>

          {isPanelOpen ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                id="cost-rules-refresh"
                disabled={isLoadingRules}
                onClick={() => void loadRules()}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> Atualizar
              </button>

              {canWrite && !isFormOpen ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  id="cost-rules-create"
                  onClick={openCreateForm}
                >
                  <PlusIcon className="bi" aria-hidden="true" /> Nova regra
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div
        className="form-card-body cost-rules-panel"
        id="cost-rules-panel"
        hidden={!isPanelOpen}
      >
        {pinnedSheet ? (
          <>
            <div className="form-hint" id="cost-rules-scope">
              Versão da ficha técnica: {pinnedSheet.version_label}
              {versionId !== null ? ` (#${versionId})` : ''}
              {' · '}
              {item?.name ?? configuration?.catalog_item?.name ?? 'item do catálogo'}
            </div>

            {!accessDenied ? (
              <div className="form-hint" id="cost-rules-summary">
                {!isLoadingRules ? (
                  <>
                    {costRuleListSummary(rules)}
                    {' — '}
                  </>
                ) : null}
                <span id="cost-rules-maintenance-note">{COST_RULE_MAINTENANCE_NOTE}</span>
              </div>
            ) : null}
          </>
        ) : (
          <div className="alert alert-warning">
            <span>
              Este item ainda não tem versão de ficha técnica fixada: as regras de custo são
              cadastradas por item e versão, então nada pode ser criado aqui antes do rascunho
              da configuração existir.
            </span>
          </div>
        )}

        {accessDenied ? (
          <div className="alert alert-warning" id="cost-rules-access-denied">
            <span>
              Seu perfil não tem permissão para consultar regras de custo
              (<code>commercial.cost_rules.view</code>). A tela continua disponível para a
              configuração do item.
            </span>
          </div>
        ) : null}

        {accessDenied ? null : (
          <>
            {writeDenied ? (
              <div className="alert alert-info" id="cost-rules-write-denied">
                <span>
                  Seu perfil consulta as regras, mas não pode alterá-las
                  (<code>commercial.cost_rules.create</code>/
                  <code>commercial.cost_rules.update</code>). Os controles de escrita ficam
                  desabilitados.
                </span>
              </div>
            ) : null}

            {contextError ? (
              <div className="alert alert-warning" id="cost-rules-context-error">
                <span>{contextError}</span>
              </div>
            ) : null}

            {isLoadingContext && !contextError ? (
              <div className="form-hint">Carregando etapas, materiais e recursos da versão...</div>
            ) : null}

            {listError ? (
              <div className="alert alert-danger" role="alert">
                <span>{listError}</span>
              </div>
            ) : null}

            {statusError ? (
              <div className="alert alert-danger" role="alert">
                <span>{statusError}</span>
              </div>
            ) : null}

            {isFormOpen ? (
              <CostRuleForm
                rule={editingRule}
                values={values}
                errors={fieldErrors}
                formError={formError}
                isSaving={isSaving}
                stages={stageChoices}
                materialLinks={materialLinkChoices}
                materials={materials}
                resources={resources}
                units={units}
                attributes={attributes}
                onChange={patchValues}
                onConditionChange={changeCondition}
                onEffectChange={changeEffect}
                onSubmit={() => void handleSave()}
                onCancel={closeForm}
              />
            ) : null}

            {isLoadingRules ? (
              <div className="form-hint">Carregando regras de custo...</div>
            ) : (
              <DataGrid
                data={rules}
                columns={columns}
                rowKey={(rule) => String(rule.id)}
                searchable
                searchPlaceholder="Buscar por código, nome, condição ou efeito"
                searchBy={[
                  (rule) => rule.code,
                  (rule) => rule.name,
                  (rule) => costRuleConditionSummary(rule, resolver),
                  (rule) => costRuleEffectSummary(rule, resolver),
                  (rule) => rule.precedence,
                ]}
                showToolbar
                paginate={false}
                emptyMessage="Nenhuma regra de custo cadastrada para esta versão."
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

type CostRuleFormProps = {
  /** `null` = criação. */
  rule: CostRule | null;
  values: CostRuleFormValues;
  errors: CostRuleFieldErrors;
  formError: string | null;
  isSaving: boolean;
  stages: StageChoice[];
  materialLinks: MaterialLinkChoice[];
  materials: TechnicalSheetMaterialOption[];
  resources: TechnicalSheetResourceOption[];
  units: TechnicalSheetUnitOption[];
  attributes: AttributeChoice[];
  onChange: (patch: Partial<CostRuleFormValues>) => void;
  onConditionChange: (value: string) => void;
  onEffectChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
};

/**
 * Formulário de `CB1-E10`.
 *
 * Os campos visíveis são **exatamente** os que o corpo vai levar: `changeCondition`
 * e `changeEffect` limpam o que a troca invalida, e `buildCostRulePayload` anula o
 * resto — a tela nunca envia um valor que não esteja mostrando.
 *
 * Duas recusas da tela que o backend aceitaria (ver cabeçalho): `option_ids` virou
 * caixa de seleção só em `attribute_option_in` (é o único caminho que grava a
 * tabela `item_cost_effect_rule_options`) e `add_stage`/`has_customer_material`
 * não são oferecidos, porque não têm efeito/alvo implementados.
 */
function CostRuleForm({
  rule,
  values,
  errors,
  formError,
  isSaving,
  stages,
  materialLinks,
  materials,
  resources,
  units,
  attributes,
  onChange,
  onConditionChange,
  onEffectChange,
  onSubmit,
  onCancel,
}: CostRuleFormProps) {
  const formId = rule === null ? 'cost-rule-create' : `cost-rule-edit-${rule.id}`;
  const selectedAttribute =
    attributes.find((attribute) => String(attribute.id) === values.catalog_item_attribute_id)
    ?? null;
  const condition = costRuleCondition(values.condition_type);
  const effect = costRuleEffect(values.effect_type);
  const target = effect?.target ?? null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  const field = (
    key: string,
    label: string,
    control: ReactNode,
    hint?: string,
  ) => (
    <div
      className={`form-group${errors[key] ? ' has-error' : ''}`}
      data-step={costRuleFormStepOf(key) ?? undefined}
    >
      <label className="form-label" htmlFor={`${formId}-${key}`}>
        {label}
      </label>
      {control}
      {hint ? <div className="form-hint">{hint}</div> : null}
      {errors[key] ? <div className="form-error">{errors[key]}</div> : null}
    </div>
  );

  /**
   * Cabeçalho de um dos três grupos de `COST_RULE_FORM_STEPS` (W3 §3.3). O título
   * e a explicação vêm da fonte única do módulo puro — a tela não inventa texto.
   */
  const stepHead = (id: CostRuleFormStepId): ReactNode => {
    const definition: CostRuleFormStep | undefined = COST_RULE_FORM_STEPS.find(
      (step) => step.id === id,
    );

    if (!definition) return null;

    return (
      <div className="cost-rule-step-head">
        <span className="cost-rule-step-index" aria-hidden="true">
          {definition.index}
        </span>
        <div>
          <h4 id={`${formId}-step-${definition.id}`}>{definition.title}</h4>
          <p className="form-hint">{definition.description}</p>
        </div>
      </div>
    );
  };

  return (
    <form className="form-card" id={formId} onSubmit={handleSubmit} noValidate>
      <div className="form-card-header">
        <div>
          <h3>{rule === null ? 'Nova regra de custo' : `Editar regra ${rule.code}`}</h3>
          <p>
            Três grupos — identificação, quando aplicar e o que alterar. A condição decide
            quando a regra vale; o efeito decide o que ela muda na composição.
            {rule === null ? ' A regra é criada ativa.' : ' O estado não muda aqui.'}
          </p>
        </div>

        <span className="badge badge-inactive">
          {rule === null ? 'Nova' : rule.is_active ? 'Ativa' : 'Inativa'}
        </span>
      </div>

      <div className="form-card-body">
        {formError ? (
          <div className="alert alert-danger" role="alert">
            <span>{formError}</span>
          </div>
        ) : null}

        <section
          className="form-section-soft cost-rule-step"
          data-step="identification"
          aria-labelledby={`${formId}-step-identification`}
        >
          {stepHead('identification')}

          <div className="form-grid">
            {field(
              'name',
              'Nome',
              <input
                id={`${formId}-name`}
                className="form-input"
                type="text"
                autoComplete="off"
                maxLength={COST_RULE_NAME_MAX}
                value={values.name}
                disabled={isSaving}
                onChange={(event) => onChange({ name: event.target.value })}
              />,
              `Como a regra aparece na listagem (até ${COST_RULE_NAME_MAX} caracteres).`,
            )}

            {field(
              'code',
              'Código',
              <input
                id={`${formId}-code`}
                className="form-input"
                type="text"
                autoComplete="off"
                maxLength={COST_RULE_CODE_MAX}
                value={values.code}
                disabled={isSaving}
                onChange={(event) => onChange({ code: event.target.value })}
              />,
              `Identificador curto e único na versão (até ${COST_RULE_CODE_MAX} caracteres).`,
            )}

            {field(
              'notes',
              'Observações',
              <textarea
                id={`${formId}-notes`}
                className="form-input"
                rows={2}
                maxLength={COST_RULE_NOTES_MAX}
                value={values.notes}
                disabled={isSaving}
                onChange={(event) => onChange({ notes: event.target.value })}
              />,
              `Opcional, até ${COST_RULE_NOTES_MAX} caracteres.`,
            )}
          </div>
        </section>

        <section
          className="form-section-soft cost-rule-step"
          data-step="application"
          aria-labelledby={`${formId}-step-application`}
        >
          {stepHead('application')}

          <div className="form-grid">
            {field(
              'condition_type',
              'Tipo de condição',
              <select
                id={`${formId}-condition_type`}
                className="form-select"
                value={values.condition_type}
                disabled={isSaving}
                onChange={(event) => onConditionChange(event.target.value)}
              >
                {COST_RULE_CONDITIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>,
              condition?.description ?? 'Condição não reconhecida pelo vocabulário.',
            )}

            {condition?.requiresAttribute ? (
              field(
                'catalog_item_attribute_id',
                'Característica',
                <select
                  id={`${formId}-catalog_item_attribute_id`}
                  className="form-select"
                  value={values.catalog_item_attribute_id}
                  disabled={isSaving || attributes.length === 0}
                  onChange={(event) =>
                    onChange({
                      catalog_item_attribute_id: event.target.value,
                      compare_option_id: '',
                      option_ids: [],
                    })
                  }
                >
                  <option value="">Selecione...</option>
                  {attributes.map((attribute) => (
                    <option key={attribute.id} value={String(attribute.id)}>
                      {attribute.name}
                    </option>
                  ))}
                </select>,
                attributes.length === 0
                  ? 'Este item não tem características cadastradas: esta condição não pode ser usada.'
                  : 'Característica do item comparada pela regra.',
              )
            ) : null}

            {conditionUsesSingleOption(values.condition_type) ? (
              field(
                'compare_option_id',
                'Opção comparada',
                <select
                  id={`${formId}-compare_option_id`}
                  className="form-select"
                  value={values.compare_option_id}
                  disabled={isSaving || selectedAttribute === null}
                  onChange={(event) => onChange({ compare_option_id: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {(selectedAttribute?.options ?? []).map((option) => (
                    <option key={option.id} value={String(option.id)}>
                      {option.value}
                    </option>
                  ))}
                </select>,
                selectedAttribute === null
                  ? 'Escolha a característica primeiro.'
                  : 'A regra vale quando a configuração escolhe esta opção.',
              )
            ) : null}

            {conditionUsesOptionSet(values.condition_type) ? (
              <div
                className={`form-group full-width${errors.option_ids ? ' has-error' : ''}`}
                data-step="application"
              >
                <span className="form-label">Opções da condição</span>

                {selectedAttribute === null ? (
                  <div className="form-hint">Escolha a característica primeiro.</div>
                ) : selectedAttribute.options.length === 0 ? (
                  <div className="form-hint">A característica escolhida não tem opções.</div>
                ) : (
                  <div className="stage-checkboxes" id={`${formId}-option_ids`}>
                    {selectedAttribute.options.map((option) => (
                      <label className="form-check" key={option.id}>
                        <input
                          type="checkbox"
                          checked={values.option_ids.includes(option.id)}
                          disabled={isSaving}
                          onChange={(event) =>
                            onChange({
                              option_ids: event.target.checked
                                ? [...values.option_ids, option.id].sort(
                                    (left, right) => left - right,
                                  )
                                : values.option_ids.filter((id) => id !== option.id),
                            })
                          }
                        />
                        <span className="form-check-label">{option.value}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="form-hint">
                  A regra vale quando a configuração escolhe qualquer uma das opções marcadas.
                </div>
                {errors.option_ids ? <div className="form-error">{errors.option_ids}</div> : null}
              </div>
            ) : null}

            {conditionUsesMeasureField(values.condition_type) ? (
              field(
                'measure_field',
                'Medida',
                <select
                  id={`${formId}-measure_field`}
                  className="form-select"
                  value={values.measure_field}
                  disabled={isSaving}
                  onChange={(event) => onChange({ measure_field: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {COST_RULE_MEASURE_FIELDS.map((measure) => (
                    <option key={measure.value} value={measure.value}>
                      {measure.label}
                    </option>
                  ))}
                </select>,
                'Medida da configuração comparada com a faixa.',
              )
            ) : null}

            {conditionUsesRange(values.condition_type) ? (
              <>
                {field(
                  'compare_number_min',
                  'Início da faixa',
                  <input
                    id={`${formId}-compare_number_min`}
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={values.compare_number_min}
                    disabled={isSaving}
                    onChange={(event) => onChange({ compare_number_min: event.target.value })}
                  />,
                  COST_RULE_DECIMAL_HINTS.compare_number,
                )}

                {field(
                  'compare_number_max',
                  'Fim da faixa',
                  <input
                    id={`${formId}-compare_number_max`}
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={values.compare_number_max}
                    disabled={isSaving}
                    onChange={(event) => onChange({ compare_number_max: event.target.value })}
                  />,
                  'A faixa é inclusiva nas duas pontas.',
                )}
              </>
            ) : null}

            {conditionUsesBoolean(values.condition_type) ? (
              field(
                'compare_boolean',
                'Valor da característica',
                <select
                  id={`${formId}-compare_boolean`}
                  className="form-select"
                  value={values.compare_boolean}
                  disabled={isSaving}
                  onChange={(event) => onChange({ compare_boolean: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  <option value="true">Sim</option>
                  <option value="false">Não</option>
                </select>,
                'A regra vale quando a característica booleana tem este valor.',
              )
            ) : null}
            {field(
              'precedence',
              'Precedência',
              <input
                id={`${formId}-precedence`}
                className="form-input"
                type="number"
                inputMode="numeric"
                min={COST_RULE_PRECEDENCE_MIN}
                max={COST_RULE_PRECEDENCE_MAX}
                value={values.precedence}
                disabled={isSaving}
                onChange={(event) => onChange({ precedence: event.target.value })}
              />,
              `Ordem de aplicação: menor número é avaliado antes (${COST_RULE_PRECEDENCE_MIN} a ${COST_RULE_PRECEDENCE_MAX}).`,
            )}
          </div>
        </section>

        <section
          className="form-section-soft cost-rule-step"
          data-step="effect"
          aria-labelledby={`${formId}-step-effect`}
        >
          {stepHead('effect')}

          <div className="form-grid">
            {field(
              'effect_type',
              'Tipo de efeito',
              <select
                id={`${formId}-effect_type`}
                className="form-select"
                value={values.effect_type}
                disabled={isSaving}
                onChange={(event) => onEffectChange(event.target.value)}
              >
                <option value="">Selecione...</option>
                {COST_RULE_EFFECTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>,
              effect?.description ?? 'Escolha o efeito: ele decide o alvo e os valores.',
            )}

            {target === 'stage' ? (
              field(
                'target_stage_id',
                'Etapa alvo',
                <select
                  id={`${formId}-target_stage_id`}
                  className="form-select"
                  value={values.target_stage_id}
                  disabled={isSaving || stages.length === 0}
                  onChange={(event) => onChange({ target_stage_id: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {stages.map((stage) => (
                    <option key={stage.id} value={String(stage.id)}>
                      {stage.label}
                    </option>
                  ))}
                </select>,
                stages.length === 0
                  ? 'A versão fixada não tem etapas: não há etapa para este efeito.'
                  : 'Etapa da versão fixada que recebe o efeito.',
              )
            ) : null}

            {target === 'material_link' ? (
              field(
                'target_material_link_id',
                'Material alvo',
                <select
                  id={`${formId}-target_material_link_id`}
                  className="form-select"
                  value={values.target_material_link_id}
                  disabled={isSaving || materialLinks.length === 0}
                  onChange={(event) => onChange({ target_material_link_id: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {materialLinks.map((link) => (
                    <option key={link.id} value={String(link.id)}>
                      {link.label} — {link.stageLabel}
                    </option>
                  ))}
                </select>,
                materialLinks.length === 0
                  ? 'A versão fixada não tem material vinculado: não há vínculo para este efeito.'
                  : 'Vínculo de material da versão fixada que recebe o efeito.',
              )
            ) : null}

            {effectUsesMaterial(values.effect_type) ? (
              field(
                'value_material_id',
                'Material substituto',
                <select
                  id={`${formId}-value_material_id`}
                  className="form-select"
                  value={values.value_material_id}
                  disabled={isSaving || materials.length === 0}
                  onChange={(event) => onChange({ value_material_id: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {materials.map((material) => (
                    <option key={material.id} value={String(material.id)}>
                      {material.name} ({material.code})
                    </option>
                  ))}
                </select>,
                'Material da empresa que passa a compor o vínculo.',
              )
            ) : null}

            {effectUsesConsumptionSource(values.effect_type) ? (
              field(
                'consumption_source',
                'Origem da quantidade',
                <select
                  id={`${formId}-consumption_source`}
                  className="form-select"
                  value={values.consumption_source}
                  disabled={isSaving}
                  onChange={(event) => onChange({ consumption_source: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {COST_RULE_CONSUMPTION_SOURCES.map((source) => (
                    <option key={source.value} value={source.value}>
                      {source.label}
                    </option>
                  ))}
                </select>,
                COST_RULE_CONSUMPTION_SOURCES.find(
                  (source) => source.value === values.consumption_source,
                )?.description ?? 'Fixo vale por unidade; área multiplica pela área da configuração.',
              )
            ) : null}

            {effectRequiresQuantity(values.effect_type) ? (
              field(
                'value_quantity',
                costRuleQuantityLabel(values.consumption_source),
                <input
                  id={`${formId}-value_quantity`}
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={values.value_quantity}
                  disabled={isSaving}
                  onChange={(event) => onChange({ value_quantity: event.target.value })}
                />,
                costRuleQuantityHint(values.consumption_source),
              )
            ) : null}

            {effectUsesUnit(values.effect_type) ? (
              field(
                'value_unit',
                'Unidade de consumo',
                <select
                  id={`${formId}-value_unit`}
                  className="form-select"
                  value={values.value_unit}
                  disabled={isSaving || units.length === 0}
                  onChange={(event) => onChange({ value_unit: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {units.map((unit) => (
                    <option key={unit.code} value={unit.code}>
                      {unit.label}
                    </option>
                  ))}
                </select>,
                'Unidade usada para medir o consumo do material neste vínculo.',
              )
            ) : null}

            {effectUsesMinutes(values.effect_type) ? (
              field(
                'value_minutes',
                'Minutos',
                <input
                  id={`${formId}-value_minutes`}
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={values.value_minutes}
                  disabled={isSaving}
                  onChange={(event) => onChange({ value_minutes: event.target.value })}
                />,
                COST_RULE_DECIMAL_HINTS.value_minutes,
              )
            ) : null}

            {effectUsesResource(values.effect_type) ? (
              field(
                'value_resource_id',
                'Recurso',
                <select
                  id={`${formId}-value_resource_id`}
                  className="form-select"
                  value={values.value_resource_id}
                  disabled={isSaving || resources.length === 0}
                  onChange={(event) => onChange({ value_resource_id: event.target.value })}
                >
                  <option value="">Selecione...</option>
                  {resources.map((resource) => (
                    <option key={resource.id} value={String(resource.id)}>
                      {resource.name}
                    </option>
                  ))}
                </select>,
                resources.length === 0
                  ? 'A versão fixada não tem recurso vinculado a esta etapa.'
                  : 'Recurso da empresa que entra ou sai da etapa alvo.',
              )
            ) : null}

            {effectUsesResourceQuantity(values.effect_type) ? (
              field(
                'quantity',
                'Quantidade do recurso',
                <input
                  id={`${formId}-quantity`}
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={values.quantity}
                  disabled={isSaving}
                  onChange={(event) => onChange({ quantity: event.target.value })}
                />,
                `${COST_RULE_DECIMAL_HINTS.quantity} Opcional: em branco vale 1.`,
              )
            ) : null}

            {effectUsesPrimaryFlag(values.effect_type) ? (
              field(
                'is_primary',
                'Recurso principal',
                <select
                  id={`${formId}-is_primary`}
                  className="form-select"
                  value={values.is_primary}
                  disabled={isSaving}
                  onChange={(event) => onChange({ is_primary: event.target.value })}
                >
                  <option value="">Não</option>
                  <option value="true">Sim</option>
                  <option value="false">Não</option>
                </select>,
                'Marca o recurso como principal quando ele é o responsável pela etapa.',
              )
            ) : null}
          </div>
        </section>

        <div className="form-group-actions">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? 'Salvando...' : rule === null ? 'Criar regra' : 'Salvar regra'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={isSaving}
            onClick={onCancel}
          >
            Cancelar
          </button>
        </div>
      </div>
    </form>
  );
}
