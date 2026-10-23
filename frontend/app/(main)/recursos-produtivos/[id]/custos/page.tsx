'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowPathIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import IconActionButton from '@/components/ui/IconActionButton';
import {
  emptyProductiveResourceMeta,
  formatHourlyCost,
  formatResourceDate,
  formatVariationPercent,
  productiveResourceService,
  type ProductiveResource,
  type ProductiveResourceCostHistoryEntry,
} from '@/services/productiveResourceService';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const COST_COMPONENT_LABELS: Record<'hourly_cost' | 'fixed_setup_cost', string> = {
  hourly_cost: 'Hora-máquina',
  fixed_setup_cost: 'Preparação fixa',
};

const changedComponentsSummary = (entry: ProductiveResourceCostHistoryEntry): string => {
  if (!entry.changed_components || entry.changed_components.length === 0) {
    return 'Cadastro inicial';
  }

  return entry.changed_components
    .map((component) => COST_COMPONENT_LABELS[component] ?? component)
    .join(' + ');
};

export default function RecursoProdutivoCostHistoryPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <RecursoProdutivoCostHistoryContent />
    </Suspense>
  );
}

function RecursoProdutivoCostHistoryContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const resourceId = Number(rawId);

  const [resource, setResource] = useState<ProductiveResource | null>(null);
  const [entries, setEntries] = useState<ProductiveResourceCostHistoryEntry[]>([]);
  const [meta, setMeta] = useState(emptyProductiveResourceMeta());
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadResource = useCallback(async () => {
    if (!rawId || !Number.isInteger(resourceId) || resourceId <= 0) {
      setLoadError('Identificador de recurso produtivo inválido.');
      return;
    }

    try {
      const data = await productiveResourceService.get(resourceId);
      setResource(data);
    } catch (err: any) {
      const status = err?.response?.status;

      setLoadError(
        status === 404
          ? 'Recurso produtivo não encontrado.'
          : err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar o recurso produtivo.',
      );
    }
  }, [rawId, resourceId]);

  const loadHistory = useCallback(
    async (showFullLoading: boolean) => {
      if (!rawId || !Number.isInteger(resourceId) || resourceId <= 0) {
        setIsLoading(false);
        return;
      }

      try {
        if (showFullLoading) {
          setIsLoading(true);
        } else {
          setIsRefreshing(true);
        }

        setLoadError(null);

        const result = await productiveResourceService.costHistory(resourceId, {
          page,
          per_page: perPage,
        });

        setEntries(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setEntries([]);
        setMeta(emptyProductiveResourceMeta());
        setLoadError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar o histórico de custo do recurso produtivo.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, perPage, rawId, resourceId],
  );

  useEffect(() => {
    void loadResource();
    void loadHistory(true);
  }, [loadHistory, loadResource]);

  const columns = useMemo<Array<DataGridColumn<ProductiveResourceCostHistoryEntry>>>(
    () => [
      {
        key: 'changed_at',
        header: 'Vigência',
        width: '12%',
        render: (entry) => formatResourceDate(entry.changed_at),
      },
      {
        key: 'changed_components',
        header: 'Componentes',
        width: '15%',
        render: (entry) => changedComponentsSummary(entry),
      },
      {
        key: 'hourly_cost',
        header: 'Custo hora-máquina',
        width: '20%',
        align: 'right',
        render: (entry) =>
          entry.previous_cost === null ? (
            <strong>{formatHourlyCost(entry.new_cost)}</strong>
          ) : (
            <span>
              {formatHourlyCost(entry.previous_cost)} →{' '}
              <strong>{formatHourlyCost(entry.new_cost)}</strong>
            </span>
          ),
      },
      {
        key: 'fixed_setup_cost',
        header: 'Custo fixo de preparação',
        width: '18%',
        align: 'right',
        render: (entry) =>
          entry.previous_fixed_setup_cost === null && entry.new_fixed_setup_cost === null ? (
            '-'
          ) : (
            <span>
              {formatHourlyCost(entry.previous_fixed_setup_cost)} →{' '}
              <strong>{formatHourlyCost(entry.new_fixed_setup_cost)}</strong>
            </span>
          ),
      },
      {
        key: 'variation_percent',
        header: 'Variação',
        width: '10%',
        align: 'right',
        render: (entry) => formatVariationPercent(entry.variation_percent),
      },
      {
        key: 'user',
        header: 'Responsável',
        width: '14%',
        render: (entry) => entry.user?.name || '-',
      },
      {
        key: 'created_at',
        header: 'Registrado em',
        width: '11%',
        render: (entry) => formatResourceDate(entry.created_at),
      },
    ],
    [],
  );

  if (isLoading) {
    return (
      <div style={{ padding: '80px', textAlign: 'center' }}>
        Carregando histórico de custo...
      </div>
    );
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Máquinas e equipamentos / Histórico de custo"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Histórico de custos do recurso</h1>
          <p>
            {resource
              ? `${resource.name} (${resource.code}) · hora-máquina ${formatHourlyCost(resource.hourly_cost)} · preparação fixa ${formatHourlyCost(resource.fixed_setup_cost)} · vigência ${formatResourceDate(resource.cost_updated_at)}`
              : 'Registros append-only das alterações de custo hora-máquina e custo fixo de preparação.'}
          </p>
        </div>

        <div className="header-actions">
          {resource ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => router.push(`/recursos-produtivos/${resource.id}`)}
            >
              <PencilSquareIcon className="bi" /> Editar recurso
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => router.push('/recursos-produtivos')}
          >
            Voltar
          </button>
        </div>
      </div>

      {loadError ? <div className="alert alert-danger">{loadError}</div> : null}

      <div className="alert alert-info">
        O histórico é somente leitura: cada alteração de custo hora-máquina ou de custo fixo de
        preparação gera um novo registro e nenhum valor anterior é sobrescrito.
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <div className="filter-group">
            <IconActionButton
              tooltip="Atualizar histórico"
              onClick={() => void loadHistory(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={entries}
          columns={columns}
          rowKey={(entry) => String(entry.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhuma alteração de custo registrada para este recurso produtivo."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação do histórico de custo">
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
    </>
  );
}

