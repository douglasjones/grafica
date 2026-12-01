'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  PencilSquareIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import IconActionButton from '@/components/ui/IconActionButton';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import {
  emptyTechnicalSheetAbilities,
  formatBaseQuantity,
  formatTechnicalSheetDate,
  technicalSheetService,
  technicalSheetStatusBadgeClass,
  type TechnicalSheetAbilities,
  type TechnicalSheetDetail,
  type TechnicalSheetFormOptions,
  type TechnicalSheetVersion,
  type TechnicalSheetVersionSummary,
} from '@/services/technicalSheetService';
import TechnicalSheetBlockerList from '../TechnicalSheetBlockerList';
import TechnicalSheetCostPanel from '../TechnicalSheetCostPanel';
import TechnicalSheetVersionEditor from '../TechnicalSheetVersionEditor';
import { focusElementById } from '../technicalSheetBlockerTargets';
import {
  READINESS_EMPTY_NOTE,
  READINESS_PENDING_LABEL,
  READINESS_READY_LABEL,
  READINESS_READY_SELECTOR_SUFFIX,
  READINESS_READY_SHORT_LABEL,
  READINESS_SCOPE_NOTE,
} from '../technicalSheetReadinessCopy';

type TabKey = 'visao-geral' | 'versao' | 'historico';

const TAB_ITEMS: Array<TabsItem<TabKey>> = [
  { key: 'visao-geral', label: 'Visão geral' },
  { key: 'versao', label: 'Versão' },
  { key: 'historico', label: 'Histórico' },
];

const TAB_KEYS: TabKey[] = ['visao-geral', 'versao', 'historico'];

const emptyOptions = (): TechnicalSheetFormOptions => ({
  items: [],
  operations: [],
  resources: [],
  materials: [],
  units: [],
  attributes: [],
  setup_cost_modes: [],
});

/** Rascunho tem prioridade na abertura; sem ele, a versão vigente (§6.3). */
const resolveDefaultVersionId = (detail: TechnicalSheetDetail): number | null => {
  const draft = detail.versions.find((item) => item.status === 'draft');

  if (draft) return draft.id;
  if (detail.current_version) return detail.current_version.id;

  const ordered = [...detail.versions].sort((left, right) => right.version - left.version);

  return ordered[0]?.id ?? null;
}

/**
 * FIX-02-B — retorno ao fluxo comercial. Quem chega de "Configurar item"
 * (`?retorno=comercial&item=<id>`) volta à configuração daquele item; o
 * parâmetro só orienta a navegação, não muda nada da ficha.
 */
const readOriginItemId = (searchParams: URLSearchParams): number | null => {
  const raw = searchParams.get('item');

  if (raw === null || raw.trim() === '') return null;

  const parsed = Number(raw);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export default function FichaTecnicaDetalhePage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <FichaTecnicaDetalheContent />
    </Suspense>
  );
}

function FichaTecnicaDetalheContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const sheetId = Number(rawId);

  /**
   * Contexto de origem (GRAF-UX-03 §3.3, P-1.5): a listagem envia
   * `?tab=versao&version=<id>` ao retomar um rascunho. Sem este parâmetro o
   * detalhe cairia no padrão "rascunho mais recente", que funciona por
   * coincidência — a versão indicada é respeitada explicitamente.
   */
  const requestedVersionParam = Number(searchParams.get('version'));
  const requestedVersionId =
    Number.isInteger(requestedVersionParam) && requestedVersionParam > 0
      ? requestedVersionParam
      : null;

  /** `?tab=` explícito vence qualquer padrão (deep link/refresh de F1). */
  const requestedTabParam = searchParams.get('tab');

  /**
   * FIX-02-B — retorno ao fluxo comercial: a ficha foi aberta a partir da
   * configuração de um item. O aviso diz o que falta e devolve à tela de
   * origem; sem o parâmetro, nada muda.
   */
  const returnsToCommercial = searchParams.get('retorno') === 'comercial';
  const requestedOriginItemId = returnsToCommercial ? readOriginItemId(searchParams) : null;

  const [detail, setDetail] = useState<TechnicalSheetDetail | null>(null);
  const [versions, setVersions] = useState<TechnicalSheetVersionSummary[]>([]);
  const [version, setVersion] = useState<TechnicalSheetVersion | null>(null);
  const [options, setOptions] = useState<TechnicalSheetFormOptions>(emptyOptions);
  const [permissions, setPermissions] = useState<TechnicalSheetAbilities>(
    emptyTechnicalSheetAbilities(),
  );
  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    TAB_KEYS.includes(requestedTabParam as TabKey) ? (requestedTabParam as TabKey) : 'visao-geral',
  );
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const selectedVersionRef = useRef<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVersionLoading, setIsVersionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<
    { type: 'tab'; key: TabKey } | { type: 'version'; id: number } | null
  >(null);
  const [versionDialog, setVersionDialog] = useState<'create' | 'active' | null>(null);
  const [isProcessingVersion, setIsProcessingVersion] = useState(false);
  /**
   * GRAF-UX-03-F2 (CA-UX-08): clique em uma pendência da Visão geral. `path` é o
   * mesmo texto das `calculation_blockers`; `token` força novo foco no mesmo item.
   */
  const [focusRequest, setFocusRequest] = useState<{ path: string; token: number } | null>(null);
  const focusTokenRef = useRef(0);
  /** DP-02 aplica o padrão uma única vez por carga — não rouba a aba do usuário. */
  const defaultTabAppliedRef = useRef(false);


  const loadSheet = useCallback(
    async (preferredVersionId?: number | null) => {
      if (!Number.isInteger(sheetId) || sheetId <= 0) {
        setLoadError('Identificador de ficha técnica inválido.');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setLoadError(null);

        const [detailData, permissionData] = await Promise.all([
          technicalSheetService.find(sheetId),
          technicalSheetService.permissions().catch(() => emptyTechnicalSheetAbilities()),
        ]);

        setDetail(detailData);
        setVersions(detailData.versions);
        setPermissions(permissionData);
        setOptions(await technicalSheetService.options(detailData.catalog_item_id));

        const requested = preferredVersionId ?? selectedVersionRef.current ?? requestedVersionId;
        const requestedExists =
          typeof requested === 'number'
          && detailData.versions.some((item) => item.id === requested);
        const target = requestedExists ? requested : resolveDefaultVersionId(detailData);

        selectedVersionRef.current = target;
        setSelectedVersionId(target);
        setVersion(target ? await technicalSheetService.findVersion(sheetId, target) : null);
      } catch (err: any) {
        const status = err?.response?.status;

        setLoadError(
          status === 404
            ? 'Ficha técnica não encontrada.'
            : err?.response?.data?.message
              || err?.message
              || 'Falha ao carregar a ficha técnica.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [requestedVersionId, sheetId],
  );

  useEffect(() => {
    void loadSheet();
  }, [loadSheet]);

  /**
   * GRAF-UX-03-F2 (DP-02): com rascunho em andamento a ficha abre direto na aba
   * da versão editável — é o único lugar onde o trabalho pode ser concluído.
   * `?tab=` explícito (deep link e refresh da F1) sempre vence, e a decisão
   * acontece uma única vez por carga para não tirar o usuário da aba escolhida.
   */
  useEffect(() => {
    if (!detail || defaultTabAppliedRef.current) return;

    defaultTabAppliedRef.current = true;

    if (requestedTabParam) return;

    if (detail.versions.some((item) => item.status === 'draft')) {
      setActiveTab('versao');
    }
  }, [detail, requestedTabParam]);

  const loadVersion = async (versionId: number) => {
    try {
      setIsVersionLoading(true);
      setPageError(null);

      const data = await technicalSheetService.findVersion(sheetId, versionId);

      selectedVersionRef.current = versionId;
      setSelectedVersionId(versionId);
      setVersion(data);
    } catch (err: any) {
      setPageError(
        err?.response?.data?.message || err?.message || 'Falha ao carregar a versão.',
      );
    } finally {
      setIsVersionLoading(false);
    }
  };

  const handleTabChange = (key: TabKey) => {
    if (key === activeTab) return;

    if (isDirty) {
      setPendingNavigation({ type: 'tab', key });
      return;
    }

    setActiveTab(key);
  };

  /**
   * GRAF-UX-03-F2 (CA-UX-08/CA-UX-09): a Visão geral lista as pendências do
   * backend e leva ao campo correspondente dentro da aba da versão.
   */
  const handleResolveBlockerFromOverview = (path: string) => {
    focusTokenRef.current += 1;
    setFocusRequest({ path, token: focusTokenRef.current });
    handleTabChange('versao');
  };

  /**
   * GRAF-UX-03-F2 (CA-UX-09): o contrato §6.4-D mantém "Ativar versão"
   * desabilitado enquanto houver pendências. Esta ação é o caminho explícito
   * para o requisito de foco: abre a aba da versão e leva o foco ao primeiro
   * item do checklist.
   */
  const handleShowBlockers = () => {
    if (isDirty) {
      setPendingNavigation({ type: 'tab', key: 'versao' });
      return;
    }

    handleTabChange('versao');

    window.setTimeout(() => {
      const firstBlocker = document.querySelector<HTMLButtonElement>(
        '#version-blockers button',
      );

      if (firstBlocker) {
        firstBlocker.focus();
        return;
      }

      focusElementById('version-blockers');
    }, 120);
  };

  /** Pendência sem campo no editor (`catalog_item_id`): o dado está na identificação. */
  const handleGoToIdentification = () => {
    handleTabChange('visao-geral');
    window.setTimeout(() => focusElementById('identification-section'), 80);
  };

  const handleVersionChange = (nextId: number) => {
    if (nextId === selectedVersionId) return;

    if (isDirty) {
      setPendingNavigation({ type: 'version', id: nextId });
      return;
    }

    void loadVersion(nextId);
  };

  const handleCreateVersion = async () => {
    if (!detail) return;

    try {
      setIsProcessingVersion(true);
      setPageError(null);

      const result = await technicalSheetService.createVersion(detail.id, {
        origin_version_id: version?.id ?? null,
      });

      setVersionDialog(null);
      setIsDirty(false);
      setActiveTab('versao');
      setSuccessMessage(result.message || 'Nova versão criada em rascunho.');
      await loadSheet(result.data.id);
    } catch (err: any) {
      setVersionDialog(null);
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao criar uma nova versão.',
      );
    } finally {
      setIsProcessingVersion(false);
    }
  };

  const handleConfirmVersionAction = async () => {
    if (!detail || !version || versionDialog !== 'active') return;

    try {
      setIsProcessingVersion(true);
      setPageError(null);

      const result = await technicalSheetService.changeVersionStatus(
        detail.id,
        version.id,
        'active',
      );

      setVersionDialog(null);
      setSuccessMessage(result.message || 'Versão ativada com sucesso.');
      await loadSheet(version.id);
    } catch (err: any) {
      setVersionDialog(null);
      setPageError(
        err?.response?.data?.message || err?.message || 'Falha ao ativar a versão.',
      );
    } finally {
      setIsProcessingVersion(false);
    }
  };

  const draftVersion = versions.find((item) => item.status === 'draft') ?? null;
  const canUpdate = permissions.update;
  const hasOtherVersions = versions.length > 1;
  const statusLabel = detail?.status_label ?? '-';

  /**
   * GRAF-UX-03-F2 (D-06/P-2.1): unidade comercial por extenso via
   * `options.units`. O código cru (`thousand`) é dado de API e não deve ser
   * rótulo de tela; sem tradução disponível, o próprio código é preservado.
   */
  const commercialUnitLabel = (unit: string | null | undefined): string => {
    if (!unit) return '-';

    return options.units.find((option) => option.code === unit)?.label ?? unit;
  };

  if (isLoading) {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando ficha técnica...</div>;
  }

  if (!permissions.view && !loadError) {
    return <ForbiddenAccess />;
  }

  if (loadError || !detail) {
    return (
      <>
        <ContextualBreadcrumbBar
          breadcrumb="Cadastros técnicos / Fichas técnicas"
          origin={contextualOrigin}
        />

        <div className="page-header">
          <div>
            <h1>Ficha técnica indisponível</h1>
            <p>Não foi possível abrir a ficha técnica solicitada.</p>
          </div>
        </div>

        <div className="alert alert-danger">
          {loadError || 'Ficha técnica não encontrada.'}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => router.push('/fichas-tecnicas')}
        >
          Voltar para a lista de fichas técnicas
        </button>
      </>
    );
  }

  const versionColumns: Array<DataGridColumn<TechnicalSheetVersionSummary>> = [
    {
      key: 'version',
      header: 'Versão',
      width: '8%',
      render: (row) => `v${row.version}`,
    },
    {
      key: 'status',
      header: 'Situação',
      width: '10%',
      render: (row) => (
        <span className={technicalSheetStatusBadgeClass(row.status)}>{row.status_label}</span>
      ),
    },
    {
      key: 'base',
      header: 'Lote base',
      width: '12%',
      render: (row) => formatBaseQuantity(row.base_quantity, row.base_unit_label),
    },
    {
      key: 'stages',
      header: 'Etapas',
      width: '7%',
      render: (row) => row.stages_count,
    },
    {
      key: 'ready',
      /**
       * GRAF-BASE-04.C1.A01: a coluna deixa de se chamar "Pronto para cálculo"
       * porque `calculation_ready` só confirma a estrutura (D-2 é do custo).
       */
      header: 'Aptidão estrutural',
      width: '12%',
      render: (row) => (row.calculation_ready ? READINESS_READY_SHORT_LABEL : READINESS_PENDING_LABEL),
    },
    {
      key: 'created_at',
      header: 'Criada em',
      width: '10%',
      render: (row) => formatTechnicalSheetDate(row.created_at),
    },
    {
      key: 'created_by',
      header: 'Criada por',
      width: '12%',
      render: (row) => row.created_by_name ?? '-',
    },
    {
      key: 'activated_at',
      header: 'Ativada em',
      width: '10%',
      render: (row) => formatTechnicalSheetDate(row.activated_at),
    },
    {
      key: 'inactivated_at',
      header: 'Inativada em',
      width: '10%',
      render: (row) => formatTechnicalSheetDate(row.inactivated_at),
    },
    {
      key: 'origin',
      header: 'Origem',
      width: '8%',
      render: (row) => {
        if (!row.origin_version_id) return '-';

        const origin = versions.find((item) => item.id === row.origin_version_id);

        return origin ? `#v${origin.version}` : `#${row.origin_version_id}`;
      },
    },
    {
      key: 'actions',
      header: 'Ações',
      width: '8%',
      align: 'right',
      render: (row) => (
        <div className="table-actions">
          <IconActionButton
            tooltip="Visualizar"
            aria-label={`Visualizar versão ${row.version}`}
            onClick={() => {
              handleVersionChange(row.id);
              setActiveTab('versao');
            }}
          >
            <EyeIcon className="bi" />
          </IconActionButton>
        </div>
      ),
    },
  ];

  /**
   * FIX-02-B: item de origem da volta ao comercial. Vem do parâmetro quando
   * existe e, na falta dele, do próprio vínculo da ficha.
   */
  const commercialOriginItemId = requestedOriginItemId ?? detail.catalog_item_id;

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb={`Cadastros técnicos / Fichas técnicas / ${detail.code}`}
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>{detail.name}</h1>
          <p>
            Produto: {detail.catalog_item_name || '-'} ({detail.catalog_item_code || '-'}) ·
            Unidade comercial: {commercialUnitLabel(detail.catalog_item_unit)} · Código:{' '}
            {detail.code} · Situação: {statusLabel}
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger
            mode="contextual"
            pageTitle={`Ficha técnica ${detail.code}`}
          />

          {draftVersion && canUpdate ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleTabChange('versao')}
            >
              <PencilSquareIcon className="bi" /> Editar rascunho
            </button>
          ) : null}

          {draftVersion && canUpdate && (version?.calculation_blockers.length ?? 0) > 0 ? (
            <button
              type="button"
              id="version-show-blockers"
              className="btn btn-secondary"
              onClick={handleShowBlockers}
            >
              <ExclamationTriangleIcon className="bi" /> Ver pendências
            </button>
          ) : null}

          {draftVersion && canUpdate ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!version?.calculation_ready || isDirty || isProcessingVersion}
              title={
                !version?.calculation_ready
                  ? 'Resolva as pendências para ativar.'
                  : isDirty
                    ? 'Salve o rascunho antes de ativar.'
                    : undefined
              }
              onClick={() => setVersionDialog('active')}
            >
              <CheckCircleIcon className="bi" /> Ativar versão
            </button>
          ) : null}

          <button
            type="button"
            className={draftVersion ? 'btn btn-secondary' : 'btn btn-primary'}
            disabled={Boolean(draftVersion) || !canUpdate || isProcessingVersion}
            title={draftVersion ? 'Já existe um rascunho em edição.' : undefined}
            onClick={() => setVersionDialog('create')}
          >
            <PlusIcon className="bi" /> Nova versão
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            id="fichas-tecnicas-detail-back"
            onClick={() => router.push(
              returnsToCommercial
                ? `/fichas-tecnicas?catalog_item_id=${commercialOriginItemId}&retorno=comercial`
                : '/fichas-tecnicas',
            )}
          >
            Voltar
          </button>
        </div>
      </div>

      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}
      {pageError ? <div className="alert alert-danger">{pageError}</div> : null}

      {returnsToCommercial ? (
        <div className="alert alert-info" id="sheet-detail-commercial-return">
          <span>
            Você chegou aqui para resolver a ficha técnica do item
            {' '}
            {detail.catalog_item_code || detail.catalog_item_name || `#${detail.catalog_item_id}`}.
            {' '}
            A configuração comercial do item é liberada quando existir uma única versão ativa.
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id="sheet-detail-commercial-return-link"
            onClick={() => router.push(`/configuracoes-comerciais/nova?item=${commercialOriginItemId}`)}
          >
            Voltar à configuração comercial
          </button>
        </div>
      ) : null}

      {draftVersion ? (
        <div className="alert alert-info">
          Existe um rascunho em edição (v{draftVersion.version}). Ele precisa ser salvo e
          ativado, ou descartado, antes de criar outra versão.
        </div>
      ) : null}

      <Tabs
        items={TAB_ITEMS}
        activeKey={activeTab}
        onChange={handleTabChange}
        ariaLabel="Seções da ficha técnica"
      />

      <div style={{ marginTop: '16px' }}>
        {activeTab === 'visao-geral' ? (
          <>
            <div
              id="identification-section"
              tabIndex={-1}
              className="form-card"
              style={{ marginBottom: '16px' }}
            >
              <div className="form-card-header">
                <div>
                  <h3>Identificação</h3>
                  <p>Dados da ficha e do produto vinculado.</p>
                </div>
                <span className={technicalSheetStatusBadgeClass(detail.status)}>
                  {detail.status_label}
                </span>
              </div>

              <div className="form-card-body">
                <div className="form-grid">
                  <div className="form-group">
                    <span className="form-label">Código</span>
                    <strong>{detail.code}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Nome</span>
                    <strong>{detail.name}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Produto do catálogo</span>
                    <strong>
                      {detail.catalog_item_code || '-'} · {detail.catalog_item_name || '-'}
                    </strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Unidade comercial</span>
                    <strong>{commercialUnitLabel(detail.catalog_item_unit)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Versões</span>
                    <strong>{detail.versions_count}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Atualizada em</span>
                    <strong>{formatTechnicalSheetDate(detail.updated_at)}</strong>
                  </div>
                </div>

                {detail.notes ? (
                  <div className="form-group">
                    <span className="form-label">Observações</span>
                    <p>{detail.notes}</p>
                  </div>
                ) : null}
              </div>
            </div>
            {version ? (
              <div className="form-card" style={{ marginBottom: '16px' }}>
                <div className="form-card-header">
                  <div>
                    <h3>Versão em foco · v{version.version}</h3>
                    <p>Dados declarados da versão selecionada.</p>
                  </div>
                  <span className={technicalSheetStatusBadgeClass(version.status)}>
                    {version.status_label}
                  </span>
                </div>

                <div className="form-card-body">
                  <div className="form-grid">
                    <div className="form-group">
                      <span className="form-label">Lote base</span>
                      <strong>
                        {formatBaseQuantity(version.base_quantity, version.base_unit_label)}
                      </strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Fator comercial</span>
                      <strong>
                        {version.commercial_unit_factor
                          ? `1 ${version.commercial_unit_label || version.commercial_unit} = ${version.commercial_unit_factor} ${version.base_unit_label || version.base_unit}`
                          : 'Não se aplica (unidades iguais)'}
                      </strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Vigência a partir de</span>
                      <strong>{formatTechnicalSheetDate(version.effective_from)}</strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Etapas</span>
                      <strong>{version.stages_count}</strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Vínculos de recursos</span>
                      <strong>{version.resources_count}</strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Vínculos de materiais</span>
                      <strong>{version.materials_count}</strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Variáveis</span>
                      <strong>{version.variables_count}</strong>
                    </div>
                    <div className="form-group">
                      <span className="form-label">Criada em</span>
                      <strong>{formatTechnicalSheetDate(version.created_at)}</strong>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="alert alert-info">
                Esta ficha ainda não possui versões cadastradas.
              </div>
            )}

            {/*
              * GRAF-UX-03-F2 (P-2.4 / CA-UX-11): resumo do roteiro na Visão geral.
              * Lista compacta dos dados já carregados — nenhuma requisição nova e
              * nenhum cálculo; aprofundar continua sendo papel da aba Versão.
              */}
            {version && version.stages.length > 0 ? (
              <div id="roteiro-summary" className="form-card" style={{ marginBottom: '16px' }}>
                <div className="form-card-header">
                  <div>
                    <h3>Resumo do roteiro</h3>
                    <p>Etapas, operações e vínculos declarados na versão em foco.</p>
                  </div>
                  <span className="badge badge-inactive">
                    {version.stages.length} etapa(s)
                  </span>
                </div>

                <div className="form-card-body">
                  <ul
                    aria-label="Resumo do roteiro"
                    style={{
                      listStyle: 'none',
                      margin: 0,
                      padding: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    {version.stages.map((stage) => (
                      <li
                        key={stage.id}
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          flexWrap: 'wrap',
                          gap: '10px',
                          padding: '10px 12px',
                          border: '1px solid var(--border)',
                          borderRadius: '10px',
                        }}
                      >
                        <span className="badge badge-inactive">{stage.sequence}</span>

                        <strong>{stage.label?.trim() || 'Etapa sem rótulo'}</strong>

                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                          {stage.operation_code ? `${stage.operation_code} · ` : ''}
                          {stage.operation_name ?? 'operação não selecionada'}
                          {stage.is_outsourced ? ' · terceirizada' : ''}
                        </span>

                        <span
                          style={{
                            marginLeft: 'auto',
                            display: 'flex',
                            gap: '12px',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8125rem',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span>
                            {stage.resources.length} recurso(s) · {stage.materials.length}{' '}
                            material(is)
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}

            <div className="form-card" id="readiness-card">
              <div className="form-card-header">
                <div>
                  <h3>Aptidão para cálculo</h3>
                  <p id="readiness-scope-note">{READINESS_SCOPE_NOTE}</p>
                </div>
                {version?.calculation_ready ? (
                  <span className="badge badge-active" id="readiness-badge">
                    <CheckCircleIcon
                      className="bi"
                      aria-hidden="true"
                      style={{ width: 16, height: 16 }}
                    />{' '}
                    {READINESS_READY_LABEL}
                  </span>
                ) : (
                  <span className="badge badge-suspended" id="readiness-badge">
                    <ExclamationTriangleIcon
                      className="bi"
                      aria-hidden="true"
                      style={{ width: 16, height: 16 }}
                    />{' '}
                    {READINESS_PENDING_LABEL}
                  </span>
                )}
              </div>

              <div className="form-card-body">
                {version && version.calculation_blockers.length > 0 ? (
                  <TechnicalSheetBlockerList
                    blockers={version.calculation_blockers}
                    onResolve={handleResolveBlockerFromOverview}
                  />
                ) : (
                  <p
                    id="readiness-empty"
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <CheckCircleIcon
                      className="bi"
                      aria-hidden="true"
                      style={{ width: 16, height: 16, color: 'var(--success)' }}
                    />{' '}
                    {READINESS_EMPTY_NOTE}
                  </p>
                )}
              </div>
            </div>

            {/*
              GRAF-BASE-04.C1 §9.5: custo estimado na Visão geral, logo após a
              aptidão — o mesmo lugar em que o usuário confere se a versão está
              pronta. O painel só precifica versão ativa (D-5) e não grava nada.
            */}
            <TechnicalSheetCostPanel
              sheetId={detail.id}
              version={version}
              versions={versions}
              onSelectVersion={handleVersionChange}
            />
          </>
        ) : null}

        {activeTab === 'versao' ? (
          <>
            <div className="form-card" style={{ marginBottom: '16px' }}>
              <div className="form-card-body">
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label" htmlFor="version-selector">
                      Versão em edição / leitura
                    </label>
                    <select
                      id="version-selector"
                      className="form-select"
                      value={selectedVersionId ?? ''}
                      onChange={(event) => handleVersionChange(Number(event.target.value))}
                    >
                      {versions.map((item) => (
                        <option key={item.id} value={item.id}>
                          v{item.version} · {item.status_label}
                          {/*
                            GRAF-BASE-04.C1.H03 (achado H01-F01): o sufixo vem
                            do vocabulário compartilhado e diz apenas "estrutura
                            apta" — `calculation_ready` não avalia o custo de
                            cadastro (D-2), então o seletor não promete cálculo.
                            Versão com pendência estrutural segue sem sufixo.
                          */}
                          {item.calculation_ready ? READINESS_READY_SELECTOR_SUFFIX : ''}
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      Versões não rascunho abrem em modo somente leitura (§6.4-1).
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {isVersionLoading ? (
              <div className="alert alert-info">Carregando versão...</div>
            ) : null}

            {version ? (
              <TechnicalSheetVersionEditor
                key={version.id}
                sheetId={detail.id}
                version={version}
                itemUnit={detail.catalog_item_unit ?? ''}
                options={options}
                canUpdate={canUpdate}
                hasOtherVersions={hasOtherVersions}
                focusRequest={focusRequest}
                onFocusRequestHandled={() => setFocusRequest(null)}
                onGoToIdentification={handleGoToIdentification}
                canCreateVersion={canUpdate && !draftVersion}
                onRequestNewVersion={() => setVersionDialog('create')}
                onRefreshOptions={async () => {
                  const next = await technicalSheetService.options(detail.catalog_item_id);

                  setOptions(next);

                  return next;
                }}
                onDirtyChange={setIsDirty}
                onChanged={async (message) => {
                  if (message) setSuccessMessage(message);

                  await loadSheet(version.id);
                }}
              />
            ) : (
              <div className="alert alert-info">
                Nenhuma versão disponível para esta ficha.
              </div>
            )}
          </>
        ) : null}

        {activeTab === 'historico' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Histórico de versões</h3>
                <p>
                  Somente leitura: versões não rascunho nunca são editadas. O histórico é a
                  fonte de rastreio do congelamento (§6.5).
                </p>
              </div>
              <span className="badge badge-inactive">{versions.length} versão(ões)</span>
            </div>

            <div className="form-card-body">
              <DataGrid
                data={[...versions].sort((left, right) => right.version - left.version)}
                columns={versionColumns}
                rowKey={(row) => String(row.id)}
                showToolbar={false}
                paginate={versions.length > 10}
                initialPageSize={10}
                emptyMessage="Nenhuma versão registrada para esta ficha."
              />
            </div>
          </div>
        ) : null}
      </div>

      {versionDialog === 'create' ? (
        <AlertDialog
          type="info"
          title="Nova versão"
          message={`Será criada uma nova versão da ficha "${detail.name}" a partir da versão em foco. A versão atual é preservada como histórico.`}
          confirmText={isProcessingVersion ? 'Criando...' : 'Criar nova versão'}
          onClose={isProcessingVersion ? undefined : () => setVersionDialog(null)}
          onConfirm={isProcessingVersion ? undefined : () => void handleCreateVersion()}
        />
      ) : null}

      {versionDialog === 'active' && version ? (
        <AlertDialog
          type="warning"
          title="Ativar versão"
          message={`A versão ${version.version} será ativada e passará a ser a versão vigente da ficha. Versões ativadas não podem ser editadas nem excluídas.`}
          confirmText={isProcessingVersion ? 'Ativando...' : 'Ativar versão'}
          onClose={isProcessingVersion ? undefined : () => setVersionDialog(null)}
          onConfirm={
            isProcessingVersion ? undefined : () => void handleConfirmVersionAction()
          }
        />
      ) : null}

      {pendingNavigation ? (
        <AlertDialog
          type="warning"
          title="Alterações não salvas"
          message="Existem alterações não salvas neste rascunho. Se continuar, as alterações serão perdidas."
          confirmText="Descartar alterações e continuar"
          onClose={() => {
            setPendingNavigation(null);
            /* GRAF-UX-03-F2: navegação cancelada não pode deixar foco pendente. */
            setFocusRequest(null);
          }}
          onConfirm={() => {
            const pending = pendingNavigation;

            setPendingNavigation(null);
            setIsDirty(false);

            if (pending.type === 'tab') {
              setActiveTab(pending.key);
              return;
            }

            setFocusRequest(null);
            void loadVersion(pending.id);
          }}
        />
      ) : null}
    </>
  );
}
