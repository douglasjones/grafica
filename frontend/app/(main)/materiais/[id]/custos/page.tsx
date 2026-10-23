'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowPathIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import IconActionButton from '@/components/ui/IconActionButton';
import {
  emptyMaterialMeta,
  formatMaterialCost,
  formatMaterialDate,
  formatVariationPercent,
  materialService,
  type Material,
  type MaterialCostHistoryEntry,
} from '@/services/materialService';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export default function MaterialCostHistoryPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <MaterialCostHistoryContent />
    </Suspense>
  );
}

function MaterialCostHistoryContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const materialId = Number(rawId);

  const [material, setMaterial] = useState<Material | null>(null);
  const [entries, setEntries] = useState<MaterialCostHistoryEntry[]>([]);
  const [meta, setMeta] = useState(emptyMaterialMeta());
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMaterial = useCallback(async () => {
    if (!rawId || !Number.isInteger(materialId) || materialId <= 0) {
      setLoadError('Identificador de material inválido.');
      return;
    }

    try {
      const data = await materialService.get(materialId);
      setMaterial(data);
    } catch (err: any) {
      const status = err?.response?.status;

      setLoadError(
        status === 404
          ? 'Material não encontrado.'
          : err?.response?.data?.message || err?.message || 'Falha ao carregar o material.',
      );
    }
  }, [materialId, rawId]);

  const loadHistory = useCallback(
    async (showFullLoading: boolean) => {
      if (!rawId || !Number.isInteger(materialId) || materialId <= 0) {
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

        const result = await materialService.costHistory(materialId, { page, per_page: perPage });

        setEntries(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setEntries([]);
        setMeta(emptyMaterialMeta());
        setLoadError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar o histórico de custo do material.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [materialId, page, perPage, rawId],
  );

  useEffect(() => {
    void loadMaterial();
    void loadHistory(true);
  }, [loadMaterial, loadHistory]);

  const columns = useMemo<Array<DataGridColumn<MaterialCostHistoryEntry>>>(
    () => [
      {
        key: 'changed_at',
        header: 'Vigência',
        width: '16%',
        render: (entry) => formatMaterialDate(entry.changed_at),
      },
      {
        key: 'previous_cost',
        header: 'Custo anterior',
        width: '18%',
        align: 'right',
        render: (entry) => (entry.previous_cost === null ? '-' : formatMaterialCost(entry.previous_cost)),
      },
      {
        key: 'new_cost',
        header: 'Novo custo',
        width: '18%',
        align: 'right',
        render: (entry) => <strong>{formatMaterialCost(entry.new_cost)}</strong>,
      },
      {
        key: 'variation_percent',
        header: 'Variação',
        width: '14%',
        align: 'right',
        render: (entry) => formatVariationPercent(entry.variation_percent),
      },
      {
        key: 'user',
        header: 'Responsável',
        width: '20%',
        render: (entry) => entry.user?.name || '-',
      },
      {
        key: 'created_at',
        header: 'Registrado em',
        width: '14%',
        render: (entry) => formatMaterialDate(entry.created_at),
      },
    ],
    [],
  );

  if (isLoading) {
    return (
      <div style={{ padding: '80px', textAlign: 'center' }}>Carregando histórico de custo...</div>
    );
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Materiais e insumos / Histórico de custo"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Histórico de custo</h1>
          <p>
            {material
              ? `${material.name} (${material.code}) · custo atual ${formatMaterialCost(material.reference_cost)} · vigência ${formatMaterialDate(material.cost_updated_at)}`
              : 'Registros append-only das alterações de custo de referência.'}
          </p>
        </div>

        <div className="header-actions">
          {material ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => router.push(`/materiais/${material.id}`)}
            >
              <PencilSquareIcon className="bi" /> Editar material
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => router.push('/materiais')}
          >
            Voltar
          </button>
        </div>
      </div>

      {loadError ? <div className="alert alert-danger">{loadError}</div> : null}

      <div className="alert alert-info">
        O histórico é somente leitura: cada alteração de custo relevante gera um novo registro e
        nenhum valor anterior é sobrescrito.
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
          emptyMessage="Nenhuma alteração de custo registrada para este material."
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
