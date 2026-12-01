'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import IconActionButton from '@/components/ui/IconActionButton';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import { useAuth } from '@/hooks/useAuth';
import {
  TECHNICAL_SHEET_STATUS_OPTIONS,
  emptyTechnicalSheetAbilities,
  emptyTechnicalSheetListMeta,
  formatTechnicalSheetDate,
  technicalSheetService,
  technicalSheetStatusBadgeClass,
  type TechnicalSheetAbilities,
  type TechnicalSheetItemOption,
  type TechnicalSheetStatus,
  type TechnicalSheetSummary,
} from '@/services/technicalSheetService';
import type { MenuItem } from '@/types/menu';
import {
  READINESS_READY_SHORT_LABEL,
  READINESS_READY_TITLE,
} from './technicalSheetReadinessCopy';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasTechnicalSheetModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.technical_sheets'
      || item.route === '/fichas-tecnicas';

    return matchesCurrentItem || hasTechnicalSheetModuleAccess(item.children || []);
  });

/**
 * FIX-02-B — marca de retorno ao fluxo comercial (`?retorno=comercial`).
 *
 * É o caminho de volta de quem saiu de "Configurar item" porque falta a ficha:
 * a lista abre **do item de origem** e oferece a volta. Nenhum parâmetro cria
 * ou ativa nada; só filtra e navega.
 */
const COMERCIAL_RETURN_MARKER = 'comercial'

/** Lê o item de origem (`catalog_item_id`); `null` quando ausente ou inválido. */
const readOriginItemId = (value: string | null): number | null => {
  if (value === null || value.trim() === '') return null

  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

/** "3 etapas" — a versão corrente é a única que descreve o roteiro (R-15). */
const stagesSummary = (sheet: TechnicalSheetSummary): string => {
  const stages = sheet.current_version?.stages_count;

  if (stages === null || stages === undefined) return '-';
  if (stages === 0) return 'Sem etapas';
  if (stages === 1) return '1 etapa';

  return `${stages} etapas`;
};

const versionSummary = (sheet: TechnicalSheetSummary): string => {
  const version = sheet.current_version;

  if (!version) return '-';

  return `v${version.version} · ${version.status_label}`;
};

export default function FichasTecnicasPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton breadcrumb="Fichas técnicas / Cadastros técnicos" title="Fichas técnicas" />
      }
    >
      <FichasTecnicasContent />
    </Suspense>
  );
}

function FichasTecnicasContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  /** FIX-02-B: item de origem e marca de retorno ao fluxo comercial. */
  const originItemId = readOriginItemId(searchParams.get('catalog_item_id'));
  const returnsToCommercial = originItemId !== null
    && searchParams.get('retorno') === COMERCIAL_RETURN_MARKER;
  const { menu, company, user } = useAuth();

  const [sheets, setSheets] = useState<TechnicalSheetSummary[]>([]);
  const [itemOptions, setItemOptions] = useState<TechnicalSheetItemOption[]>([]);
  const [meta, setMeta] = useState(emptyTechnicalSheetListMeta());
  const [permissions, setPermissions] = useState<TechnicalSheetAbilities>(
    emptyTechnicalSheetAbilities(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TechnicalSheetSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [versionTarget, setVersionTarget] = useState<TechnicalSheetSummary | null>(null);
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TechnicalSheetStatus | ''>('');
  /**
   * FIX-02-B: a lista abre **filtrada pelo item de origem** quando se chega pela
   * configuração comercial; sem o parâmetro, o filtro começa vazio como antes.
   */
  const [itemFilter, setItemFilter] = useState<number | ''>(originItemId ?? '');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasTechnicalSheetModuleAccess(menu);

    try {
      const nextPermissions = await technicalSheetService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyTechnicalSheetAbilities(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess
          ? { ...emptyTechnicalSheetAbilities(), view: true }
          : emptyTechnicalSheetAbilities(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões das fichas técnicas.',
      );
    }
  }, [menu]);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions, company?.company_id, user?.group_id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, itemFilter, perPage]);

  /** Seletor de produto (§5.11) — alimenta apenas o filtro da listagem. */
  useEffect(() => {
    if (!permissions.view) return;

    let active = true;

    const loadItemOptions = async () => {
      try {
        const options = await technicalSheetService.options();

        if (active) {
          setItemOptions(options.items);
        }
      } catch {
        if (active) {
          setItemOptions([]);
        }
      }
    };

    void loadItemOptions();

    return () => {
      active = false;
    };
  }, [permissions.view]);

  const loadSheets = useCallback(
    async (showFullLoading: boolean) => {
      if (!permissions.view) {
        setIsLoading(false);
        return;
      }

      try {
        if (showFullLoading) {
          setIsLoading(true);
        } else {
          setIsRefreshing(true);
        }

        setListError(null);

        const result = await technicalSheetService.list({
          q: search,
          status: statusFilter,
          catalog_item_id: itemFilter,
          sort: 'updated_at',
          direction: 'desc',
          page,
          per_page: perPage,
        });

        setSheets(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setSheets([]);
        setMeta(emptyTechnicalSheetListMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de fichas técnicas.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [itemFilter, page, perPage, permissions.view, search, statusFilter],
  );

  useEffect(() => {
    void loadSheets(true);
  }, [loadSheets]);

  /**
   * FIX-02-B: endereço de uma ficha preservando o caminho de volta ao comercial
   * (`item`/`retorno`) quando se chegou por ali. Sem os parâmetros, o endereço
   * é exatamente o de antes.
   */
  const sheetHref = useCallback(
    (
      sheetId: number,
      tab?: 'visao-geral' | 'versao' | 'historico',
      versionId?: number,
    ) => {
      const query = new URLSearchParams();

      if (tab) query.set('tab', tab);
      if (versionId !== undefined) query.set('version', String(versionId));

      if (returnsToCommercial && originItemId !== null) {
        query.set('item', String(originItemId));
        query.set('retorno', COMERCIAL_RETURN_MARKER);
      }

      const suffix = query.toString();

      return `/fichas-tecnicas/${sheetId}${suffix ? `?${suffix}` : ''}`;
    },
    [returnsToCommercial, originItemId],
  );

  const openSheet = useCallback(
    (sheet: TechnicalSheetSummary, tab?: 'visao-geral' | 'versao' | 'historico') => {
      router.push(sheetHref(sheet.id, tab));
    },
    [router, sheetHref],
  );

  /**
   * "Nova versão" (§6.2): o endpoint cria o próximo rascunho a partir da
   * versão corrente. Fica indisponível quando já existe rascunho em edição.
   */
  const handleCreateVersion = async () => {
    if (!versionTarget) return;

    try {
      setIsCreatingVersion(true);
      setListError(null);

      const result = await technicalSheetService.createVersion(versionTarget.id, {});

      setVersionTarget(null);
      router.push(sheetHref(versionTarget.id, 'versao', result.data.id));
    } catch (err: any) {
      setVersionTarget(null);
      setListError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao criar a nova versão da ficha.',
      );
    } finally {
      setIsCreatingVersion(false);
    }
  };

  /** Exclusão lógica (R-10): só para ficha nunca ativada. */
  const handleDeleteSheet = async () => {
    if (!deleteTarget) return;

    try {
      setIsDeleting(true);
      setListError(null);

      const message = await technicalSheetService.destroy(deleteTarget.id);

      setDeleteTarget(null);
      setSuccessMessage(message || 'Ficha técnica excluída com sucesso.');
      await loadSheets(false);
    } catch (err: any) {
      setDeleteTarget(null);
      setListError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao excluir a ficha técnica.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const canCreate = permissions.create;
  const canUpdate = permissions.update;
  const canDelete = permissions.delete;

  /**
   * P-1.4 (GRAF-UX-03 §3.3): a listagem precisa distinguir "empresa ainda sem
   * fichas" de "filtros sem resultado" — antes os dois casos caíam no mesmo
   * texto genérico do grid.
   */
  const hasActiveFilters = search.trim() !== '' || statusFilter !== '' || itemFilter !== '';
  const showOnboarding = !hasActiveFilters && !listError && meta.total === 0;

  const clearFilters = useCallback(() => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setItemFilter('');
  }, []);

  /**
   * P-1 (GRAF-UX-03 §3.3): a linha é identificada pelo **nome + produto**; o
   * código é metadado secundário. As colunas `Situação` e `Atualização`
   * continuam no grid — o que muda é a identificação, que deixa de ocupar
   * duas colunas.
   */
  const columns = useMemo<Array<DataGridColumn<TechnicalSheetSummary>>>(
    () => [
      {
        key: 'identification',
        header: 'Ficha / Produto',
        width: '30%',
        render: (sheet) => (
          <div>
            <strong>{sheet.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {sheet.catalog_item_name || 'Produto não vinculado'}
            </div>
            <div style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
              {sheet.code}
            </div>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Situação',
        width: '9%',
        /** Rótulo vem do backend (§5.5); o frontend só escolhe o badge. */
        render: (sheet) => (
          <span className={technicalSheetStatusBadgeClass(sheet.status)}>
            {sheet.status_label}
          </span>
        ),
      },
      {
        key: 'version',
        header: 'Versão',
        width: '13%',
        render: (sheet) => (
          <div>
            <div>{versionSummary(sheet)}</div>
            {sheet.draft_version ? (
              <div style={{ color: 'var(--warning)', fontSize: '0.8125rem' }}>
                Rascunho v{sheet.draft_version.version} em edição
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'stages',
        header: 'Etapas',
        width: '9%',
        render: (sheet) => stagesSummary(sheet),
      },
      {
        key: 'calculation',
        header: 'Cálculo',
        width: '13%',
        /**
         * R-16: a aptidão é derivada no backend. A listagem devolve apenas
         * `calculation_ready`; a lista de pendências fica no detalhe.
         *
         * GRAF-BASE-04.C1.A01 (risco A-01): `calculation_ready` é **estrutural**
         * — não avalia custo de cadastro (D-2). O selo diz "Apta", nunca
         * "pronto para cálculo", e o `title` explicita a segunda condição.
         *
         * DP-03 não aprovada (GRAF-UX-03 §3.3, item 2): sem o contador de
         * bloqueadores no payload, a coluna exibe apenas `Pendente` — e o
         * link leva à aba Versão, onde o roteiro de correção está visível.
         */
        render: (sheet) => {
          if (!sheet.current_version) return '-';

          if (sheet.current_version.calculation_ready) {
            return (
              <span className="badge badge-active" title={READINESS_READY_TITLE}>
                <CheckCircleIcon className="bi" aria-hidden="true" /> {READINESS_READY_SHORT_LABEL}
              </span>
            );
          }

          return (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '2px',
              }}
            >
              <span
                className="badge badge-suspended"
                title="Pendências estruturais — abra a versão para ver o checklist"
              >
                <ExclamationTriangleIcon className="bi" aria-hidden="true" /> Pendente
              </span>
              <button
                type="button"
                className="btn btn-link btn-sm"
                onClick={() => openSheet(sheet, 'versao')}
                aria-label={`Ver as pendências de cálculo da ficha ${sheet.name}`}
              >
                Ver pendências
              </button>
            </div>
          );
        },
      },
      {
        key: 'updated_at',
        header: 'Atualização',
        width: '11%',
        render: (sheet) => formatTechnicalSheetDate(sheet.updated_at),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '15%',
        align: 'right',
        render: (sheet) => (
          <div className="table-actions">
            {/**
             * P-1.5: com rascunho em edição a ação primária da linha muda de
             * "Abrir" para "Continuar rascunho" — mesmo destino (`?tab=versao`
             * com `version`, que o detalhe resolve para o rascunho), rótulo
             * que responde à intenção do usuário.
             */}
            {canUpdate && sheet.draft_version ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  router.push(
                    `/fichas-tecnicas/${sheet.id}?tab=versao&version=${sheet.draft_version?.id}`,
                  )
                }
                aria-label={`Continuar o rascunho v${sheet.draft_version.version} da ficha ${sheet.name}`}
              >
                Continuar rascunho
              </button>
            ) : (
              <IconActionButton
                tooltip="Abrir"
                aria-label={`Abrir ficha técnica ${sheet.name}`}
                onClick={() => openSheet(sheet)}
              >
                <MagnifyingGlassIcon className="bi" />
              </IconActionButton>
            )}

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar ficha"
                aria-label={`Editar ficha técnica ${sheet.name}`}
                onClick={() => openSheet(sheet, 'versao')}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate && !sheet.draft_version ? (
              <IconActionButton
                tooltip="Nova versão"
                aria-label={`Criar nova versão da ficha ${sheet.name}`}
                onClick={() => setVersionTarget(sheet)}
              >
                <ArrowPathIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canDelete && sheet.status !== 'active' && !sheet.current_version?.activated_at ? (
              <IconActionButton
                tooltip="Excluir"
                aria-label={`Excluir ficha técnica ${sheet.name}`}
                onClick={() => setDeleteTarget(sheet)}
              >
                <TrashIcon className="bi" />
              </IconActionButton>
            ) : null}
          </div>
        ),
      },
    ],
    [canDelete, canUpdate, openSheet, router],
  );

  if (isLoading) {
    return (
      <PageSkeleton
        breadcrumb="Fichas técnicas / Cadastros técnicos"
        title="Fichas técnicas"
      />
    );
  }

  if (!permissions.view && !pageError) {
    return <ForbiddenAccess />;
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Fichas técnicas / Cadastros técnicos"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Fichas técnicas</h1>
          <p>
            Como cada produto é produzido: roteiro de etapas, recursos, materiais e variáveis,
            versionados e imutáveis após a ativação.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Fichas técnicas" />

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => router.push(
                returnsToCommercial
                  ? `/fichas-tecnicas/nova?item=${originItemId}&retorno=${COMERCIAL_RETURN_MARKER}`
                  : '/fichas-tecnicas/nova',
              )}
              id="fichas-tecnicas-new-sheet"
            >
              <PlusIcon className="bi" /> Nova ficha
            </button>
          ) : null}
        </div>
      </div>

      {pageError ? <div className="alert alert-danger">{pageError}</div> : null}
      {listError ? <div className="alert alert-danger">{listError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      {returnsToCommercial ? (
        <div className="alert alert-info" id="fichas-tecnicas-commercial-return">
          <span>
            Fichas do item de origem. A configuração comercial do item é liberada quando
            existir uma única versão ativa — crie a ficha, componha a versão e ative-a.
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id="fichas-tecnicas-back-to-commercial"
            onClick={() => router.push(`/configuracoes-comerciais/nova?item=${originItemId}`)}
          >
            Voltar à configuração comercial
          </button>
        </div>
      ) : null}

      {showOnboarding ? (
        <div className="table-card">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '3rem 1.5rem',
              textAlign: 'center',
            }}
          >
            <DocumentTextIcon
              style={{ width: '2.5rem', height: '2.5rem', color: 'var(--text-tertiary)' }}
              aria-hidden="true"
            />
            <h2 style={{ margin: 0, fontSize: '1.125rem' }}>Nenhuma ficha técnica cadastrada</h2>
            <p style={{ margin: 0, maxWidth: '34rem', color: 'var(--text-secondary)' }}>
              A ficha técnica descreve como o produto é produzido — lote base, etapas, recursos,
              materiais e variáveis. Ela é o ponto de partida do cadastro técnico: os demais itens
              do grupo são referenciados a partir do roteiro.
            </p>
            {/**
             * §3.8.3, item 1 (GRAF-UX-03): o estado vazio nomeia os **dois**
             * pré-requisitos e oferece os **dois** caminhos de ação (criar a
             * ficha ou conferir o cadastro de operações), em vez de uma única
             * saída. Nenhuma chamada nova: só navegação.
             */}
            <p style={{ margin: 0, maxWidth: '34rem', color: 'var(--text-secondary)' }}>
              Para começar você precisa de:
            </p>
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
                color: 'var(--text-tertiary)',
                fontSize: '0.875rem',
              }}
            >
              <li>• um produto ativo no catálogo comercial;</li>
              <li>• ao menos uma operação e acabamento cadastrados no roteiro.</li>
            </ul>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '0.5rem',
                marginTop: '0.5rem',
              }}
            >
              {canCreate ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => router.push('/fichas-tecnicas/nova')}
                >
                  <PlusIcon className="bi" /> Criar a primeira ficha
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => router.push('/operacoes-produtivas')}
              >
                Ver operações e acabamentos
              </button>
            </div>
          </div>
        </div>
      ) : (
      <div className="table-card">
        <div className="table-toolbar">
          <div className="search-box">
            <MagnifyingGlassIcon className="bi" aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar por ficha, código ou produto..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar fichas técnicas"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={itemFilter === '' ? '' : String(itemFilter)}
              onChange={(event) =>
                setItemFilter(event.target.value === '' ? '' : Number(event.target.value))
              }
              aria-label="Filtrar por produto"
            >
              <option value="">Produto</option>
              {/**
                * FIX-02-B: item de origem fora das opções (inativo ou sem acesso)
                * — o filtro continua visível com o item pedido, em vez de um
                * seletor em branco sobre uma lista vazia.
                */}
              {originItemId !== null
                && !itemOptions.some((option) => option.id === originItemId) ? (
                  <option value={originItemId}>Item de origem #{originItemId}</option>
                ) : null}
              {itemOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as TechnicalSheetStatus | '')
              }
              aria-label="Filtrar por situação"
            >
              {/* Mesmo vocabulário do grid: a coluna se chama "Situação" (§5.5). */}
              <option value="">Situação</option>
              {TECHNICAL_SHEET_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {hasActiveFilters ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                Limpar filtros
              </button>
            ) : null}

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadSheets(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={sheets}
          columns={columns}
          rowKey={(sheet) => String(sheet.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhuma ficha técnica encontrada com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação das fichas técnicas">
            <button
              type="button"
              className="page-btn"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={meta.current_page <= 1}
              aria-label="Página anterior"
            >
              Anterior
            </button>

            <span className="page-indicator" aria-live="polite">
              Página {meta.current_page} de {Math.max(1, meta.last_page)}
            </span>

            <button
              type="button"
              className="page-btn"
              onClick={() =>
                setPage((current) => Math.min(Math.max(1, meta.last_page), current + 1))
              }
              disabled={meta.current_page >= meta.last_page}
              aria-label="Próxima página"
            >
              Próxima
            </button>

            <select
              className="form-select"
              value={String(perPage)}
              onChange={(event) => setPerPage(Number(event.target.value))}
              aria-label="Itens por página"
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option} / página
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      )}

      {versionTarget ? (
        <AlertDialog
          type="info"
          title="Nova versão"
          message={`Será criada uma nova versão da ficha "${versionTarget.name}" a partir da versão corrente. A versão atual é preservada como histórico.`}
          confirmText={isCreatingVersion ? 'Criando...' : 'Criar nova versão'}
          onClose={isCreatingVersion ? undefined : () => setVersionTarget(null)}
          onConfirm={isCreatingVersion ? undefined : () => void handleCreateVersion()}
        />
      ) : null}

      {deleteTarget ? (
        <AlertDialog
          type="warning"
          title="Excluir ficha técnica"
          message={`A ficha "${deleteTarget.name}" (${deleteTarget.code}) será excluída. A exclusão só é permitida para fichas nunca ativadas; versões ativadas nunca são removidas.`}
          confirmText={isDeleting ? 'Excluindo...' : 'Excluir ficha'}
          onClose={isDeleting ? undefined : () => setDeleteTarget(null)}
          onConfirm={isDeleting ? undefined : () => void handleDeleteSheet()}
        />
      ) : null}
    </>
  );
}

