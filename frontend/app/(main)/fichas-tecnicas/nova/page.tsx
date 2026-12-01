'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import { parseDecimalInput } from '@/services/productiveResourceService';
import {
  emptyTechnicalSheetAbilities,
  technicalSheetService,
  type TechnicalSheetAbilities,
  type TechnicalSheetFormOptions,
  type TechnicalSheetItemOption,
  type TechnicalSheetPayload,
} from '@/services/technicalSheetService';

type SheetFormState = {
  catalogItemId: string;
  code: string;
  name: string;
  notes: string;
  baseQuantity: string;
  baseUnit: string;
  commercialUnitFactor: string;
  effectiveFrom: string;
  versionNotes: string;
};

type FormErrors = Record<string, string>;

/**
 * FIX-02-B — marca de retorno ao fluxo comercial (`?retorno=comercial`). Quem
 * chega da configuração comercial vem com o item de origem e o caminho de volta;
 * nada é criado nem ativado por causa do parâmetro.
 */
const COMERCIAL_RETURN_MARKER = 'comercial';

/**
 * Item de origem (`?item=`), com `catalogItemId` aceito como sinônimo legado.
 * `null` quando ausente ou inválido — a tela então se comporta como sempre.
 */
const readRequestedItemId = (searchParams: URLSearchParams): number | null => {
  const raw = searchParams.get('item') ?? searchParams.get('catalogItemId');

  if (raw === null || raw.trim() === '') return null;

  const parsed = Number(raw);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const emptyForm = (): SheetFormState => ({
  catalogItemId: '',
  code: '',
  name: '',
  notes: '',
  baseQuantity: '1',
  baseUnit: '',
  commercialUnitFactor: '',
  effectiveFrom: '',
  versionNotes: '',
});

const emptyOptions = (): TechnicalSheetFormOptions => ({
  items: [],
  operations: [],
  resources: [],
  materials: [],
  units: [],
  attributes: [],
  setup_cost_modes: [],
});

const extractFieldErrors = (err: any): FormErrors => {
  const errors = err?.response?.data?.errors;

  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors).reduce<FormErrors>((accumulator, [key, value]) => {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      accumulator[key] = value[0];
    }

    return accumulator;
  }, {});
};

const firstErrorMessage = (err: any, fallback: string): string => {
  const fieldMessage = Object.values(extractFieldErrors(err))[0];

  return fieldMessage
    || err?.response?.data?.message
    || err?.message
    || fallback;
};

export default function NovaFichaTecnicaPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <NovaFichaTecnicaContent />
    </Suspense>
  );
}

function NovaFichaTecnicaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  /**
   * FIX-02-B — chegada a partir da configuração comercial
   * (`?item=<id>&retorno=comercial`): o item de origem entra já escolhido e a
   * tela diz de onde se veio e como voltar.
   */
  const requestedItemId = readRequestedItemId(searchParams);
  const returnsToCommercial = requestedItemId !== null
    && searchParams.get('retorno') === COMERCIAL_RETURN_MARKER;

  const [permissions, setPermissions] = useState<TechnicalSheetAbilities>(
    emptyTechnicalSheetAbilities(),
  );
  const [options, setOptions] = useState<TechnicalSheetFormOptions>(emptyOptions());
  const [form, setForm] = useState<SheetFormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPage = useCallback(async () => {
    try {
      const [nextPermissions, nextOptions] = await Promise.all([
        technicalSheetService.permissions(),
        technicalSheetService.options(),
      ]);

      setPermissions(nextPermissions);
      setOptions(nextOptions);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar os dados do cadastro de fichas técnicas.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const selectedItem = useMemo<TechnicalSheetItemOption | null>(
    () => options.items.find((item) => String(item.id) === form.catalogItemId) ?? null,
    [form.catalogItemId, options.items],
  );

  const itemDimension = useMemo(() => {
    if (!selectedItem) return '';

    return options.units.find((unit) => unit.code === selectedItem.unit)?.dimension ?? '';
  }, [options.units, selectedItem]);

  /**
   * Só unidades de mesma dimensão (§5.3). A unidade comercial do item é o
   * padrão; qualquer troca exige o fator declarado — nada é inferido (DA-07).
   */
  const baseUnitOptions = useMemo(() => {
    if (!itemDimension) return options.units;

    return options.units.filter((unit) => unit.dimension === itemDimension);
  }, [itemDimension, options.units]);

  const requiresCommercialFactor =
    selectedItem !== null
    && form.baseUnit !== ''
    && form.baseUnit !== selectedItem.unit;

  const handleItemChange = (value: string) => {
    const item = options.items.find((option) => String(option.id) === value) ?? null;

    setForm((current) => ({
      ...current,
      catalogItemId: value,
      baseUnit: item ? item.unit : '',
      commercialUnitFactor: '',
    }));
  };

  /**
   * FIX-02-B — item de origem escolhido assim que as opções chegam, com a mesma
   * derivação do `handleItemChange` (unidade base do item, fator limpo). Não
   * sobrescreve escolha do usuário nem força item fora das opções (inativo ou
   * sem acesso): nesse caso o seletor fica vazio e o aviso explica.
   */
  useEffect(() => {
    if (requestedItemId === null || options.items.length === 0) return;

    setForm((current) => {
      if (current.catalogItemId !== '') return current;

      const item = options.items.find((option) => option.id === requestedItemId) ?? null;

      if (item === null) return current;

      return {
        ...current,
        catalogItemId: String(item.id),
        baseUnit: item.unit,
        commercialUnitFactor: '',
      };
    });
  }, [options.items, requestedItemId]);

  const requestedItemAvailable = requestedItemId !== null
    && options.items.some((item) => item.id === requestedItemId);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormErrors({});
    setFormError(null);

    const selectedItemOption = options.items.find(
      (item) => String(item.id) === form.catalogItemId,
    );

    const localErrors: FormErrors = {};

    if (!selectedItemOption) {
      localErrors.catalog_item_id = 'Selecione o produto do catálogo.';
    }

    if (form.code.trim() === '') {
      localErrors.code = 'Informe o código da ficha.';
    }

    if (form.name.trim() === '') {
      localErrors.name = 'Informe o nome da ficha.';
    }

    const baseQuantity = parseDecimalInput(form.baseQuantity);

    if (form.baseQuantity.trim() === '' || baseQuantity === null || baseQuantity <= 0) {
      localErrors['version.base_quantity'] = 'Informe uma quantidade de saída maior que zero.';
    }

    if (form.baseUnit === '') {
      localErrors['version.base_unit'] = 'Informe a unidade de saída.';
    }

    const commercialUnitFactor = requiresCommercialFactor
      ? parseDecimalInput(form.commercialUnitFactor)
      : null;

    if (requiresCommercialFactor
      && (form.commercialUnitFactor.trim() === ''
        || commercialUnitFactor === null
        || commercialUnitFactor <= 0)) {
      localErrors['version.commercial_unit_factor'] =
        'Informe o fator entre a saída e a unidade comercial do item.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      setFormError('Revise os campos destacados antes de gravar a ficha.');

      return;
    }

    const payload: TechnicalSheetPayload = {
      catalog_item_id: Number(form.catalogItemId),
      code: form.code.trim(),
      name: form.name.trim(),
      notes: form.notes.trim() === '' ? null : form.notes.trim(),
      version: {
        base_quantity: baseQuantity,
        base_unit: form.baseUnit,
        commercial_unit_factor: commercialUnitFactor,
        effective_from: form.effectiveFrom.trim() === '' ? null : form.effectiveFrom,
        notes: form.versionNotes.trim() === '' ? null : form.versionNotes.trim(),
        stages: [],
        variables: [],
      },
    };

    try {
      setIsSaving(true);

      const result = await technicalSheetService.create(payload);

      /*
       * GRAF-UX-03-F2: a criação já nasce com versão 1 em rascunho — o detalhe
       * abre direto no editor (`?tab=versao`), sem exigir um clique em "Versão".
       *
       * FIX-02-B: quando se veio da configuração comercial, o caminho de volta
       * viaja com a ficha (`&item=&retorno=comercial`).
       */
      router.push(
        returnsToCommercial
          ? `/fichas-tecnicas/${result.data.id}?tab=versao&item=${requestedItemId}&retorno=${COMERCIAL_RETURN_MARKER}`
          : `/fichas-tecnicas/${result.data.id}?tab=versao`,
      );
    } catch (err: any) {
      setFormErrors(extractFieldErrors(err));
      setFormError(firstErrorMessage(err, 'Falha ao cadastrar a ficha técnica.'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando cadastro...</div>;
  }

  if (!permissions.create && !loadError) {
    return <ForbiddenAccess />;
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Cadastros técnicos / Fichas técnicas / Nova ficha"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Nova ficha técnica</h1>
          <p>
            A ficha nasce na versão 1 em rascunho. As etapas, recursos, materiais e variáveis são
            preenchidos na tela da ficha, e a ativação só acontece quando o cálculo estiver pronto.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Nova ficha técnica" />
        </div>
      </div>

      {loadError ? <div className="alert alert-danger">{loadError}</div> : null}
      {formError ? <div className="alert alert-danger">{formError}</div> : null}

      {returnsToCommercial ? (
        <div className="alert alert-info" id="sheet-commercial-return">
          <span>
            {requestedItemAvailable
              ? 'Esta ficha pertence ao item que você quer configurar. Depois de compor a versão e ativá-la, volte para concluir a configuração comercial do item.'
              : 'O item de origem não está disponível como produto de ficha (item inativo ou fora do seu acesso). Escolha o produto abaixo.'}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id="sheet-commercial-return-link"
            onClick={() => router.push(`/configuracoes-comerciais/nova?item=${requestedItemId}`)}
          >
            Voltar à configuração comercial
          </button>
        </div>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Identificação</h3>
              <p>Produto do catálogo, código e nome da variação produtiva.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${formErrors.catalog_item_id ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="sheet_item">
                  Produto do catálogo <span className="req">*</span>
                </label>
                <select
                  id="sheet_item"
                  className="form-select"
                  value={form.catalogItemId}
                  onChange={(event) => handleItemChange(event.target.value)}
                >
                  <option value="">Selecione o produto</option>
                  {options.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.unit_label})
                    </option>
                  ))}
                </select>
                {formErrors.catalog_item_id ? (
                  <div className="form-error">{formErrors.catalog_item_id}</div>
                ) : (
                  <div className="form-hint">
                    Somente itens ativos do catálogo comercial. O item define a unidade comercial e
                    as características disponíveis para as variáveis.
                  </div>
                )}
              </div>

              <div className={`form-group${formErrors.code ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="sheet_code">
                  Código <span className="req">*</span>
                </label>
                <input
                  id="sheet_code"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: FT-CARTAO-9X5"
                  maxLength={40}
                  value={form.code}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                  }
                />
                {formErrors.code ? (
                  <div className="form-error">{formErrors.code}</div>
                ) : (
                  <div className="form-hint">
                    Único por empresa. Aceita letras, números, ponto, hífen e sublinhado.
                  </div>
                )}
              </div>

              <div className={`form-group${formErrors.name ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="sheet_name">
                  Nome <span className="req">*</span>
                </label>
                <input
                  id="sheet_name"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Cartão de visita 9x5 couché 300g"
                  maxLength={150}
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
                {formErrors.name ? (
                  <div className="form-error">{formErrors.name}</div>
                ) : (
                  <div className="form-hint">
                    Nomes repetidos para o mesmo produto são recusados, inclusive com diferença de
                    caixa ou acentuação.
                  </div>
                )}
              </div>

              <div className={`form-group${formErrors.notes ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="sheet_notes">
                  Observações da ficha
                </label>
                <textarea
                  id="sheet_notes"
                  className="form-input"
                  rows={2}
                  maxLength={2000}
                  placeholder="Informações internas sobre esta variante."
                  value={form.notes}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, notes: event.target.value }))
                  }
                />
                {formErrors.notes ? <div className="form-error">{formErrors.notes}</div> : null}
              </div>
            </div>
          </div>
        </div>


        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Versão 1 (rascunho)</h3>
              <p>
                Saída do roteiro e fator para a unidade comercial do item. Nenhum fator é inferido
                pelo sistema.
              </p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div
                className={`form-group${
                  formErrors['version.base_quantity'] || formErrors.base_quantity
                    ? ' has-error'
                    : ''
                }`}
              >
                <label className="form-label" htmlFor="sheet_base_quantity">
                  Quantidade de saída <span className="req">*</span>
                </label>
                <input
                  id="sheet_base_quantity"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 1000"
                  value={form.baseQuantity}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, baseQuantity: event.target.value }))
                  }
                />
                {formErrors['version.base_quantity'] || formErrors.base_quantity ? (
                  <div className="form-error">
                    {formErrors['version.base_quantity'] || formErrors.base_quantity}
                  </div>
                ) : (
                  <div className="form-hint">
                    Quantidade produzida pelo roteiro. Materiais em modo “por lote base” se referem
                    a esta quantidade.
                  </div>
                )}
              </div>

              <div
                className={`form-group${
                  formErrors['version.base_unit'] || formErrors.base_unit ? ' has-error' : ''
                }`}
              >
                <label className="form-label" htmlFor="sheet_base_unit">
                  Unidade de saída <span className="req">*</span>
                </label>
                <select
                  id="sheet_base_unit"
                  className="form-select"
                  value={form.baseUnit}
                  disabled={!selectedItem}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      baseUnit: event.target.value,
                      commercialUnitFactor:
                        event.target.value === selectedItem?.unit
                          ? ''
                          : current.commercialUnitFactor,
                    }))
                  }
                >
                  <option value="">Selecione a unidade</option>
                  {baseUnitOptions.map((unit) => (
                    <option key={unit.code} value={unit.code}>
                      {unit.label}
                    </option>
                  ))}
                </select>
                {formErrors['version.base_unit'] || formErrors.base_unit ? (
                  <div className="form-error">
                    {formErrors['version.base_unit'] || formErrors.base_unit}
                  </div>
                ) : (
                  <div className="form-hint">
                    Precisa ter a mesma dimensão da unidade do produto
                    {selectedItem ? ` (${selectedItem.unit_label})` : ''}.
                  </div>
                )}
              </div>


              {requiresCommercialFactor ? (
                <div
                  className={`form-group${
                    formErrors['version.commercial_unit_factor']
                    || formErrors.commercial_unit_factor
                      ? ' has-error'
                      : ''
                  }`}
                >
                  <label className="form-label" htmlFor="sheet_commercial_factor">
                    Fator para unidade comercial <span className="req">*</span>
                  </label>
                  <input
                    id="sheet_commercial_factor"
                    type="text"
                    inputMode="decimal"
                    className="form-input"
                    placeholder="Ex.: 0,001"
                    value={form.commercialUnitFactor}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        commercialUnitFactor: event.target.value,
                      }))
                    }
                  />
                  {formErrors['version.commercial_unit_factor']
                  || formErrors.commercial_unit_factor ? (
                    <div className="form-error">
                      {formErrors['version.commercial_unit_factor']
                        || formErrors.commercial_unit_factor}
                    </div>
                  ) : (
                    <div className="form-hint">
                      Quantas unidades comerciais ({selectedItem?.unit_label}) equivalem a uma
                      unidade de saída. A gravação recusa a ausência do fator.
                    </div>
                  )}
                </div>
              ) : null}

              <div
                className={`form-group${
                  formErrors['version.effective_from'] || formErrors.effective_from
                    ? ' has-error'
                    : ''
                }`}
              >
                <label className="form-label" htmlFor="sheet_effective_from">
                  Vigência a partir de
                </label>
                <input
                  id="sheet_effective_from"
                  type="date"
                  className="form-input"
                  value={form.effectiveFrom}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, effectiveFrom: event.target.value }))
                  }
                />
                {formErrors['version.effective_from'] || formErrors.effective_from ? (
                  <div className="form-error">
                    {formErrors['version.effective_from'] || formErrors.effective_from}
                  </div>
                ) : (
                  <div className="form-hint">
                    Opcional. Data de início de uso do roteiro; não bloqueia a ativação.
                  </div>
                )}
              </div>

              <div className="form-group full-width">
                <label className="form-label" htmlFor="sheet_version_notes">
                  Observações da versão
                </label>
                <textarea
                  id="sheet_version_notes"
                  className="form-input"
                  rows={2}
                  maxLength={2000}
                  placeholder="O que muda nesta versão do roteiro."
                  value={form.versionNotes}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, versionNotes: event.target.value }))
                  }
                />
              </div>
            </div>
          </div>
        </div>

        <div className="form-footer">
          <div className="form-footer-hint">
            Campos com <span className="req">*</span> são obrigatórios
          </div>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => router.push('/fichas-tecnicas')}
              disabled={isSaving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Criando...' : 'Criar ficha'}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

