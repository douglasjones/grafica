'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DocumentDuplicateIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import PageSkeleton from '@/components/ui/PageSkeleton';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import { useCompany } from '@/hooks/useCompany';
import { consumeFlashMessage, setFlashMessage } from '@/lib/flashMessage';
import {
  COPY_ACTION_LABEL,
  COST_RULES_ANCHOR_LABEL,
  IDENTITY_CARD_TITLE,
  IDENTITY_COMPANY_FALLBACK,
  MAX_TEXT_LENGTH,
  NEW_CONFIGURATION_TAB_LABEL,
  SAVE_ONLY_DATA_NOTE,
  SAVED_CONFIGURATIONS_TAB_LABEL,
  attributeErrorKey,
  buildItemConfigurationPayload,
  configurationChoiceLabel,
  configurationCopyBlockReason,
  configurationCopyConfirmation,
  configurationCopyFailureMessage,
  configurationEligibilityActions,
  configurationEligibilityNotice,
  configurationFormSignature,
  configurationLockReason,
  configurationPreviewContextKey,
  configurationSaveState,
  configurationSheetIdentityHint,
  configurationSheetIdentityLabel,
  configurationStatusBadgeClass,
  configurationStatusLabel,
  configurationValueTypeLabel,
  copiedConfigurationMessage,
  describeConfigurationCopyError,
  describeConfigurationError,
  emptyConfigurationPermissions,
  existingConfigurationsNotice,
  formatConfigurationArea,
  formatConfigurationMeasures,
  initialConfigurationValues,
  mapChoiceFieldErrors,
  pickMeasureFieldErrors,
  pinnedVersionNotice,
  type ConfigurableItem,
  type ConfigurationAttribute,
  type ConfigurationCatalogItemLookup,
  type ConfigurationEligibilityNotice,
  type ConfigurationFieldErrors,
  type ConfigurationFormValues,
  type ConfigurationPermissions,
  type ConfigurationSheetAccess,
  type ConfigurationSheetSnapshot,
  type ItemConfiguration,
} from '@/lib/itemConfiguration';
import itemConfigurationService from '@/services/itemConfigurationService';
import catalogService from '@/services/catalogService';
import { technicalSheetService } from '@/services/technicalSheetService';
import ItemCostRulesSection from './ItemCostRulesSection';
import ItemConfigurationPreviewPanel from './ItemConfigurationPreviewPanel';
import SavedItemConfigurationsPanel from './SavedItemConfigurationsPanel';

/**
 * SPEC GRAF-COM-B1-FE-01 — **workspace de configuração escopado ao item**
 * (`CB1-E01`…`CB1-E06`), com a prévia de custo (`CB1-E07`, `F7-H3`) e a cópia
 * para rascunho (`CB1-E08`).
 *
 * Uma tela, três entradas: `create` (`/configuracoes-comerciais/nova?item=<id>`),
 * `edit` (`/configuracoes-comerciais/<id>`, também destino de "retomar
 * rascunho") e a cópia, que sai de uma `edit` e **chega** numa `edit` nova — o
 * servidor cria o rascunho e a tela navega para ele. O estado do formulário, a
 * montagem do payload, a leitura de erro e os textos da cópia vivem em
 * `lib/itemConfiguration.ts`; aqui só há composição de tela e chamada de
 * serviço.
 *
 * O que **não** existe nesta tela, de propósito:
 * - exclusão/arquivamento: não há `DELETE` em L2 (§5.1, `D-3` da `D-UX-02`);
 * - cálculo de qualquer valor: `area_m2` é derivada no servidor e a prévia de
 *   custo é espelho do envelope do motor, apenas exibido (`DA-03`);
 * - cópia com regra própria: o `copy` do servidor revalida item, versão ativa e
 *   escolhas, e as regras de custo do item **não** são copiadas (`P-B1-19`).
 */

const BREADCRUMB = 'Comercial / Catálogo / Configuração do item';

type WorkspaceMode = 'create' | 'edit';

type ItemConfigurationWorkspaceProps = {
  mode: WorkspaceMode;
  /** `CB1-E04`: item de origem da navegação (modo `create`). */
  catalogItemId: number | null;
  /** `CB1-E05`: configuração a editar/retomar (modo `edit`). */
  configurationId: number | null;
  /** Valor bruto de `?from=` (atalho "Meu Trabalho"). */
  contextualOrigin?: string | null;
};

type LoadError = { status: number | null; message: string };

/**
 * FIX-02-A — as três leituras que **classificam** o impedimento do item. Só são
 * chamadas quando o item não está em `CB1-E02`; no caminho feliz nenhuma delas
 * roda, então a tela não ganha requisição nova.
 */
const readCatalogItemLookup = async (
  itemId: number,
): Promise<ConfigurationCatalogItemLookup> => {
  try {
    const catalogItem = await catalogService.items.get(itemId);

    return { outcome: 'found', status: catalogItem?.status ?? null };
  } catch (error) {
    // `404` é diagnóstico (o item não existe para a empresa); qualquer outra
    // falha (403, rede) significa "não foi possível medir".
    const info = describeConfigurationError(error, 'Falha ao consultar o item no catálogo.');

    return info.status === 404 ? { outcome: 'not_found' } : { outcome: 'unavailable' };
  }
};

/**
 * Fichas técnicas do item em dois totais exatos (`meta.total`): quantas são e
 * quantas têm versão ativa. `per_page: 1` porque só o total é usado.
 */
const readSheetSnapshot = async (
  itemId: number,
): Promise<ConfigurationSheetSnapshot | null> => {
  try {
    const [all, active] = await Promise.all([
      technicalSheetService.list({ catalog_item_id: itemId, per_page: 1 }),
      technicalSheetService.list({ catalog_item_id: itemId, status: 'active', per_page: 1 }),
    ]);

    return {
      total: Number(all.meta?.total ?? all.data.length),
      active: Number(active.meta?.total ?? active.data.length),
    };
  } catch {
    return null;
  }
};

/** Permissões de Fichas técnicas; sem resposta confirmada, nada é oferecido. */
const readSheetAccess = async (): Promise<ConfigurationSheetAccess> => {
  try {
    const abilities = await technicalSheetService.permissions();

    return { view: Boolean(abilities.view), create: Boolean(abilities.create) };
  } catch {
    return { view: false, create: false };
  }
};

/**
 * SPEC GRAF-UX-COM-B1-IMP-01 (W1) — a entrada contextual `?item=<id>` passa a
 * oferecer **duas ações explícitas**: consultar as configurações salvas (e
 * continuar o **mesmo** registro) ou preencher uma nova (registro
 * independente). O formulário de criação não muda; muda onde ele aparece.
 */
type CreateView = 'saved' | 'new';

const CREATE_VIEW_TABS: Array<TabsItem<CreateView>> = [
  { key: 'saved', label: SAVED_CONFIGURATIONS_TAB_LABEL },
  { key: 'new', label: NEW_CONFIGURATION_TAB_LABEL },
];

export default function ItemConfigurationWorkspace({
  mode,
  catalogItemId,
  configurationId,
  contextualOrigin = null,
}: ItemConfigurationWorkspaceProps) {
  const router = useRouter();

  const [permissions, setPermissions] = useState<ConfigurationPermissions>(
    emptyConfigurationPermissions(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  /**
   * FIX-02-A/B/C: diagnóstico do item **inelegível** (`null` = configurável).
   * Só é preenchido no modo `create`; carrega a condição medida, a regra
   * contratual e a instrução que libera a configuração.
   */
  const [eligibility, setEligibility] = useState<ConfigurationEligibilityNotice | null>(null);
  /** Permissões de Fichas técnicas para as ações do diagnóstico. */
  const [sheetAccess, setSheetAccess] = useState<ConfigurationSheetAccess>({
    view: false,
    create: false,
  });

  const [item, setItem] = useState<ConfigurableItem | null>(null);
  const [configuration, setConfiguration] = useState<ItemConfiguration | null>(null);
  const [drafts, setDrafts] = useState<ItemConfiguration[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  // W1: com configurações salvas a tela abre em **"Configurações salvas"**; sem
  // nenhuma, em **"Preencher nova"** (não há o que escolher).
  const [createView, setCreateView] = useState<CreateView>('saved');

  const [widthInput, setWidthInput] = useState('');
  const [heightInput, setHeightInput] = useState('');
  const [values, setValues] = useState<ConfigurationFormValues>({});
  const [fieldErrors, setFieldErrors] = useState<ConfigurationFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [isCopyDialogOpen, setIsCopyDialogOpen] = useState(false);

  /**
   * W2 (`GRAF-UX-COM-B1-IMP-02`): assinatura do **último estado lido/gravado**.
   * É o que permite dizer "alterações não salvas" sem comparar com o servidor e
   * sem uma segunda requisição — o `PUT` é substitutivo, então o formulário
   * inteiro é a unidade de comparação.
   */
  const [baselineSignature, setBaselineSignature] = useState('');
  /** Última falha de gravação (`null` = nenhuma): alimenta o estado "falha ao salvar". */
  const [saveFailure, setSaveFailure] = useState<string | null>(null);
  /**
   * Quantas regras de custo foram gravadas nesta sessão. Não entra no payload de
   * nada: serve só para invalidar a prévia, porque uma regra nova muda o custo
   * sem mudar o formulário.
   */
  const [costRulesVersion, setCostRulesVersion] = useState(0);

  const { company } = useCompany();

  /**
   * W1: a listagem deste item é carregada **sozinha**, para que uma falha nela
   * não derrube o preenchimento novo. `CB1-E06` continua filtrado no servidor
   * (rascunhos **deste** item, `C-HOM-01b`).
   */
  const loadDrafts = useCallback(async (itemId: number) => {
    setIsLoadingDrafts(true);
    setDraftsError(null);

    try {
      const listed = await itemConfigurationService.list({
        catalog_item_id: itemId,
        status: 'draft',
        per_page: 100,
      });

      setDrafts(listed.data);
      setCreateView(listed.data.length > 0 ? 'saved' : 'new');

      return listed.data;
    } catch (error) {
      const info = describeConfigurationError(
        error,
        'Falha ao carregar as configurações salvas deste item.',
      );

      // Lista vazia + erro dito na seção: sem leitura confirmada a tela não
      // anuncia configuração que não conseguiu verificar.
      setDrafts([]);
      setDraftsError(
        info.isForbidden
          ? 'Seu perfil não tem permissão para consultar as configurações salvas deste item.'
          : info.message,
      );
      setCreateView('saved');

      return [];
    } finally {
      setIsLoadingDrafts(false);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    let abilities = emptyConfigurationPermissions();

    try {
      abilities = await itemConfigurationService.permissions();
    } catch {
      // Sem `commercial.configurations.view` o middleware responde 403: a tela
      // cai no estado de acesso restrito em vez de anunciar ação impossível.
      abilities = emptyConfigurationPermissions();
    }

    setPermissions(abilities);

    if (!abilities.view) {
      setIsLoading(false);
      return;
    }

    try {
      const options = await itemConfigurationService.options();

      if (mode === 'edit') {
        if (configurationId === null) {
          setLoadError({ status: null, message: 'Identificador de configuração inválido.' });
          return;
        }

        const current = await itemConfigurationService.get(configurationId);
        const itemId = current.catalog_item?.id ?? null;
        const resolved = options.find((candidate) => candidate.id === itemId) ?? null;
        const initial = initialConfigurationValues(current);

        setConfiguration(current);
        setItem(resolved);
        setValues(initial.values);
        setWidthInput(initial.widthInput);
        setHeightInput(initial.heightInput);
        // W2: o que veio do servidor é a linha de base de "alterações não salvas".
        setBaselineSignature(configurationFormSignature(initial));
        setSaveFailure(null);

        return;
      }

      if (catalogItemId === null) {
        setLoadError({
          status: null,
          message:
            'Item de catálogo não informado. Abra esta tela pela ação "Configurar" do catálogo.',
        });
        return;
      }

      const resolved = options.find((candidate) => candidate.id === catalogItemId) ?? null;

      setItem(resolved);

      if (resolved === null) {
        /**
         * FIX-02-A: "não está em `CB1-E02`" não é uma condição só. Mede-se o
         * item no catálogo e as fichas dele para nomear **o que falta** —
         * início, cadastro de item ou versão — em vez de repetir a lista de
         * pré-requisitos sem dizer qual deles falhou.
         */
        const [catalogItemLookup, sheets, access] = await Promise.all([
          readCatalogItemLookup(catalogItemId),
          readSheetSnapshot(catalogItemId),
          readSheetAccess(),
        ]);

        setSheetAccess(access);
        setEligibility(
          configurationEligibilityNotice({
            configurableItem: null,
            catalogItemLookup,
            sheets,
          }),
        );

        return;
      }

      /**
       * Elegível: o diagnóstico sai de `CB1-E02`, sem consulta nova. O único
       * impedimento que sobra aqui é o de item com 2+ versões ativas, que o
       * servidor recusa (§8.2 linha 16, R4) e a tela não resolve escolhendo uma.
       * Sem impedimento a tela **não** consulta nada além do que já consultava.
       */
      const notice = configurationEligibilityNotice({
        configurableItem: resolved,
        catalogItemLookup: { outcome: 'unavailable' },
        sheets: null,
      });

      setEligibility(notice);

      if (notice !== null) {
        setSheetAccess(await readSheetAccess());
      }

      // W1: a lista alimenta a aba "Configurações salvas"; a falha dela é
      // tratada dentro de `loadDrafts` para o preenchimento novo continuar
      // utilizável mesmo sem a listagem.
      await loadDrafts(catalogItemId);

      // W2: o preenchimento novo nasce vazio — a linha de base é a tela limpa,
      // para que a primeira digitação já conte como alteração não salva.
      const empty = { widthInput: '', heightInput: '', values: {} };

      setBaselineSignature(configurationFormSignature(empty));
      setSaveFailure(null);
    } catch (error) {
      const info = describeConfigurationError(error, 'Falha ao carregar a configuração do item.');

      setLoadError({
        status: info.status,
        message: info.isForbidden
          ? 'Seu perfil não tem permissão para configurar itens comerciais.'
          : info.message,
      });
    } finally {
      setIsLoading(false);
    }
  }, [catalogItemId, configurationId, loadDrafts, mode]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  /**
   * Confirmação entre navegações (GRAF-ESTAB-01). A dependência em
   * `configurationId` cobre os dois casos possíveis do App Router na cópia, que
   * navega dentro da **mesma** rota dinâmica: página remontada ou re-render com
   * `params` novo. Em ambos o aviso é consumido uma única vez.
   */
  useEffect(() => {
    const flash = consumeFlashMessage();

    if (flash) setSuccessMessage(flash);
  }, [configurationId]);

  const lockReason = mode === 'edit' ? configurationLockReason(configuration) : null;
  /**
   * `CB1-E08`: a cópia é uma configuração **nova**, logo depende de `create` —
   * e não do estado da origem, que o servidor apenas lê.
   */
  const copyBlockReason =
    mode === 'edit' ? configurationCopyBlockReason(configuration, permissions) : null;
  const canCopy = mode === 'edit' && configuration !== null && copyBlockReason === null;
  /**
   * FIX-02-A/C: o impedimento da criação vem do diagnóstico **classificado**
   * (`configurationEligibilityNotice`), que traz a regra contratual e a
   * instrução. `eligibility` só é preenchido no modo `create`.
   */
  const creationBlock = mode === 'create' ? eligibility : null;
  const pinnedNotice =
    mode === 'edit' ? pinnedVersionNotice(configuration?.technical_sheet ?? null) : null;

  /**
   * Sem o item de `CB1-E02` não há como montar `choices` completo, e o `PUT` é
   * substitutivo — salvar apagaria as escolhas. Nesse caso a tela é só leitura.
   */
  const itemUnavailable = mode === 'edit' && item === null;
  const isReadOnly = mode === 'edit' && (itemUnavailable || lockReason !== null);
  const canSave =
    (mode === 'create' ? permissions.create : permissions.update)
    && !isReadOnly
    && creationBlock === null;

  const attributes = item?.attributes ?? [];

  /**
   * W2 — o **estado do preenchimento** em duas peças puras: a assinatura
   * (`lib/itemConfiguration.ts`) e a leitura da situação para a tela. Nenhuma
   * das duas chama o servidor, e a assinatura também alimenta a prévia.
   */
  const currentSignature = useMemo(
    () => configurationFormSignature({ widthInput, heightInput, values }),
    [heightInput, values, widthInput],
  );
  const isDirty = baselineSignature !== '' && currentSignature !== baselineSignature;
  const saveState = configurationSaveState({
    isReadOnly: !canSave,
    isSaving,
    hasFailure: saveFailure !== null,
    isDirty,
    hasRecord: configuration !== null,
  });

  /**
   * Chave de contexto da prévia: o formulário **atual**, o `updated_at` do
   * registro e o contador de regras gravadas nesta sessão. Guardar o
   * `updated_at` é o que faz a prévia ficar "anterior" também depois de salvar,
   * quando a assinatura volta a bater com a linha de base.
   */
  const previewContextKey =
    configuration === null
      ? ''
      : configurationPreviewContextKey({
          signature: currentSignature,
          savedAt: configuration.updated_at ?? null,
          costRulesVersion,
        });

  const clearSaveFailure = () => {
    setSaveFailure((current) => (current === null ? current : null));
  };

  const clearFieldError = (key: string) => {
    setFieldErrors((current) => {
      if (current[key] === undefined) return current;

      const next = { ...current };
      delete next[key];

      return next;
    });
  };

  const handleValueChange = (attributeId: number, value: string) => {
    setValues((current) => ({ ...current, [attributeId]: value }));
    clearFieldError(attributeErrorKey(attributeId));
    // W2: nova digitação invalida o aviso "falha ao salvar" — o estado volta a
    // ser "alterações não salvas", que é a verdade da tela naquele instante.
    clearSaveFailure();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSave || isSaving) return;

    const built = buildItemConfigurationPayload({
      mode,
      catalogItemId: item?.id ?? catalogItemId,
      attributes,
      values,
      widthInput,
      heightInput,
    });

    setFormError(null);
    setSuccessMessage(null);
    setFieldErrors(built.errors);

    if (built.payload === null) {
      setFormError('Revise os campos destacados antes de salvar.');
      return;
    }

    setIsSaving(true);

    try {
      if (mode === 'create') {
        const created = await itemConfigurationService.create(built.payload);

        // Confirmação levada para a tela de destino pela navegação (GRAF-ESTAB-01):
        // o aviso sobrevive ao `replace` sem `setTimeout`.
        setFlashMessage('Rascunho criado. Continue preenchendo e salve quando terminar.');
        router.replace(`/configuracoes-comerciais/${created.id}`);
        return;
      }

      if (configurationId === null) return;

      const updated = await itemConfigurationService.update(configurationId, built.payload);
      const initial = initialConfigurationValues(updated);

      setConfiguration(updated);
      setValues(initial.values);
      setWidthInput(initial.widthInput);
      setHeightInput(initial.heightInput);
      // W2: o que o servidor devolveu passa a ser a nova linha de base — sem isso
      // a tela continuaria dizendo "alterações não salvas" depois de salvar.
      setBaselineSignature(configurationFormSignature(initial));
      setSaveFailure(null);
      setSuccessMessage('Rascunho salvo.');
    } catch (error) {
      const info = describeConfigurationError(error, 'Falha ao salvar a configuração do item.');

      // W2: toda falha de gravação vira estado explícito na tela (o alerta
      // `formError` continua sendo o detalhe; este é o selo do cabeçalho).
      setSaveFailure(info.message);

      if (info.isValidation) {
        setFieldErrors({
          ...pickMeasureFieldErrors(info.fieldErrors),
          ...mapChoiceFieldErrors(info.fieldErrors, built.submittedAttributeIds),
        });
        setFormError(info.message);
      } else if (info.isForbidden) {
        setFormError('Seu perfil não tem permissão para salvar esta configuração.');
      } else if (info.isNotFound) {
        setFormError('A configuração não existe mais ou pertence a outra empresa.');
      } else if (info.isLocked) {
        setFormError(
          'A configuração está vinculada a um orçamento e não pode ser alterada. O estado da tela será atualizado.',
        );
        await loadWorkspace();
      } else {
        setFormError(info.message);
      }
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * `CB1-E08` — copia a configuração aberta para um rascunho novo.
   *
   * Nada é copiado no cliente (`P-B1-19`): a tela só confirma, chama
   * `POST /{id}/copy` e navega para o rascunho que o servidor devolveu. A
   * confirmação fecha **antes** da chamada e o botão fica desabilitado durante
   * ela, então um segundo clique não gera um segundo rascunho. Falha não recria
   * nada nem recarrega a origem em segundo plano: o servidor desfaz a transação
   * e a mensagem diz o que houve.
   */
  const handleCopy = async () => {
    if (isCopying || !canCopy || configuration === null) return;

    const sourceId = configuration.id;

    setIsCopyDialogOpen(false);
    setFormError(null);
    setSuccessMessage(null);
    setIsCopying(true);

    try {
      const copied = await itemConfigurationService.copyConfiguration(sourceId);

      // Confirmação levada ao rascunho novo pela navegação (GRAF-ESTAB-01);
      // `push` mantém a origem no histórico, o que deixa a conferência barata.
      setFlashMessage(copiedConfigurationMessage(copied.id, sourceId));
      router.push(`/configuracoes-comerciais/${copied.id}`);
    } catch (error) {
      setFormError(configurationCopyFailureMessage(describeConfigurationCopyError(error)));
    } finally {
      setIsCopying(false);
    }
  };

  /**
   * W1: as colunas de **"Configurações salvas"** migraram para
   * `SavedItemConfigurationsPanel`. Identificador, data, ficha fixada e medidas
   * seguem iguais; a coluna "Características" passou a mostrar o conteúdo real
   * em vez da contagem ("1 preenchida"), que não distinguia dois rascunhos do
   * mesmo item, e a ação de linha passou a abrir o **resumo** antes de retomar.
   */
  const handleRetryDrafts = () => {
    if (catalogItemId === null) return;

    void loadDrafts(catalogItemId);
  };

  if (isLoading) {
    return (
      <PageSkeleton
        breadcrumb={BREADCRUMB}
        title="Configuração do item"
        description="Carregando o item e as características configuráveis."
        blocks={2}
      />
    );
  }

  if (!permissions.view) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={BREADCRUMB} origin={contextualOrigin} />

        <div className="page-header">
          <div>
            <h1>Configuração do item</h1>
            <p>Configuração comercial das características de um item do catálogo.</p>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Acesso restrito</h3>
              <p>Esta tela exige a permissão de visualização das configurações comerciais.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="alert alert-danger">
              Seu perfil não tem permissão para visualizar configurações de item
              (<code>commercial.configurations.view</code>).
            </div>
          </div>
        </div>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={BREADCRUMB} origin={contextualOrigin} />

        <div className="page-header">
          <div>
            <h1>Configuração do item</h1>
            <p>Configuração comercial das características de um item do catálogo.</p>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-body">
            <div className="alert alert-danger">{loadError.message}</div>

            <div className="form-group-actions">
              <button type="button" className="btn btn-secondary" onClick={() => router.push('/catalogo')}>
                Voltar ao catálogo
              </button>

              <button type="button" className="btn btn-secondary" onClick={() => void loadWorkspace()}>
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  /**
   * FIX-02-A/C: item inelegível para configuração. A tela nomeia a condição que
   * falta, diz o que fazer e oferece **somente** as saídas que o perfil pode
   * executar. Nada é criado, ativado ou alterado daqui (fora do escopo do
   * FIX-02): as ações são navegação para a tela onde a condição se resolve.
   */
  if (mode === 'create' && item === null && eligibility !== null) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={BREADCRUMB} origin={contextualOrigin} />

        <div className="page-header">
          <div>
            <h1>Configurar item</h1>
            <p>Configuração comercial das características de um item do catálogo.</p>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-body">
            <EligibilityNoticeCard
              notice={eligibility}
              itemId={catalogItemId}
              access={sheetAccess}
            />

            <div className="form-group-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="configuration-eligibility-retry"
                onClick={() => void loadWorkspace()}
              >
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const itemLabel = item?.name ?? configuration?.catalog_item?.name ?? 'Item do catálogo';
  const pageTitle = mode === 'create' ? `Configurar: ${itemLabel}` : `Configuração #${configuration?.id ?? ''}`;
  const pageDescription =
    mode === 'create'
      ? 'Informe as medidas e as características comerciais desta configuração.'
      : 'Rascunho da configuração comercial vinculado à ficha técnica fixada na criação.';
  /**
   * W2: a ficha que a tela exibe é **a fixada** na configuração (`D-B1-09`); no
   * preenchimento novo ainda não há fixação e vale a única versão ativa do item.
   */
  const pinnedSheet = configuration?.technical_sheet ?? item?.technical_sheet ?? null;

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={BREADCRUMB} origin={contextualOrigin} />

      <div className="page-header">
        <div>
          <h1>{pageTitle}</h1>
          <p>{pageDescription}</p>
        </div>

        <div className="header-actions">
          {/*
            W2 (§2.3): o estado do preenchimento fica no cabeçalho, ao lado das
            ações, porque é a pergunta que o usuário faz antes de sair da tela.
            `aria-live` porque ele muda sem clique (ex.: "Salvando...").
          */}
          <span
            className={saveState.badgeClass}
            id="configuration-save-state"
            data-save-state={saveState.key}
            title={saveState.hint}
            aria-live="polite"
          >
            {saveState.label}
          </span>

          {/*
            Atalho — não é etapa (§2.2): as regras continuam na seção abaixo,
            com o mesmo componente da F4; o cabeçalho só evita a rolagem.
          */}
          {configuration ? (
            <a
              className="btn btn-secondary"
              id="configuration-cost-rules-link"
              href="#configuration-cost-rules"
            >
              {COST_RULES_ANCHOR_LABEL}
            </a>
          ) : null}

          {canCopy ? (
            <button
              type="button"
              className="btn btn-secondary"
              id="configuration-copy"
              onClick={() => setIsCopyDialogOpen(true)}
              disabled={isCopying}
            >
              <DocumentDuplicateIcon className="bi" aria-hidden="true" />
              {isCopying ? 'Copiando...' : COPY_ACTION_LABEL}
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.push('/catalogo')}
          >
            Voltar ao catálogo
          </button>
        </div>
      </div>

      {successMessage ? (
        <div className="alert alert-success" role="status" aria-live="polite">
          <span>{successMessage}</span>
        </div>
      ) : null}

      {formError ? (
        <div className="alert alert-danger" role="alert">
          <span>{formError}</span>
        </div>
      ) : null}

      {lockReason ? (
        <div className="alert alert-info">
          <LockClosedIcon aria-hidden="true" />
          <span>
            {lockReason} Os campos abaixo ficam em somente leitura e o rascunho
            continua disponível para consulta.
          </span>
        </div>
      ) : null}

      {creationBlock ? (
        <EligibilityNoticeCard
          notice={creationBlock}
          itemId={item?.id ?? catalogItemId}
          access={sheetAccess}
        />
      ) : null}

      {itemUnavailable ? (
        <div className="alert alert-warning">
          <span>
            As características deste item não estão disponíveis para edição (item
            inativo, sem ficha técnica com uma única versão ativa ou de outra empresa).
            O rascunho fica em somente leitura para não apagar as escolhas já gravadas.
          </span>
        </div>
      ) : null}

      {pinnedNotice ? (
        <div className="alert alert-warning">
          <span>{pinnedNotice}</span>
        </div>
      ) : null}

      {/*
        W2 (§2.1) — **duas colunas**: à esquerda o que se edita (identificação +
        dados de entrada), à direita a leitura de custo. A coluna da direita é
        `sticky` no CSS: rolar o formulário não faz a prévia sair da tela, que
        era a queixa da `P-W1-03` (resumo abaixo da grade).

        Sem configuração gravada (preenchimento novo) não há o que consultar: a
        grade vira coluna única e a prévia só aparece depois do primeiro "Criar
        rascunho" — nenhuma chamada ao motor é feita com id inexistente.
      */}
      <div className={`config-workspace${configuration ? '' : ' is-single-column'}`}>
        <div className="config-workspace-main">

          <div className="form-card" id="configuration-identity">
            <div className="form-card-header">
              <div>
                <h3>{IDENTITY_CARD_TITLE}</h3>
                <p>
                  {itemLabel}
                  {' · '}
                  nada aqui é digitado na tela: a ficha e a versão são fixadas pelo
                  servidor na criação.
                </p>
              </div>

              <span
                className={
                  configuration
                    ? configurationStatusBadgeClass(configuration.status)
                    : 'badge badge-suspended'
                }
                id="configuration-status"
              >
                {configuration ? configurationStatusLabel(configuration.status) : 'Novo rascunho'}
              </span>
            </div>

            <div className="form-card-body">
              <div className="form-grid">
                <div className="form-group">
                  <span className="form-label">Empresa</span>
                  <div>{company?.name?.trim() ? company.name : IDENTITY_COMPANY_FALLBACK}</div>
                  <div className="form-hint">
                    A configuração pertence à empresa da sessão; outra empresa não a
                    encontra.
                  </div>
                </div>

                <div className="form-group">
                  <span className="form-label">Item do catálogo</span>
                  <div>
                    {item?.code ?? configuration?.catalog_item?.code ?? '—'}
                    {' · '}
                    {item?.unit_label ?? configuration?.catalog_item?.unit_label ?? '—'}
                  </div>
                  <div className="form-hint">
                    Os atributos editáveis abaixo vêm deste item.
                  </div>
                </div>

                <div className="form-group">
                  <span className="form-label">Ficha técnica</span>
                  {/* P-W1-01: código nulo não é "sem ficha" — o rótulo cai para o nome. */}
                  <div>{configurationSheetIdentityLabel(pinnedSheet)}</div>
                  <div className="form-hint">{configurationSheetIdentityHint(pinnedSheet)}</div>
                </div>

                <div className="form-group">
                  <span className="form-label">Versão da ficha técnica</span>
                  <div>{pinnedSheet?.version_label ?? '—'}</div>
                  <div className="form-hint">
                    {pinnedSheet?.version_status
                      ? `Situação atual da versão: ${pinnedSheet.version_status}.`
                      : 'Sem versão fixada até o rascunho ser criado.'}
                  </div>
                </div>

                {configuration ? (
                  <>
                    <div className="form-group">
                      <span className="form-label">Medidas informadas</span>
                      <div>{formatConfigurationMeasures(configuration)}</div>
                    </div>

                    <div className="form-group">
                      <span className="form-label">Área calculada pelo servidor</span>
                      <div>{formatConfigurationArea(configuration.area_m2)}</div>
                      <div className="form-hint">
                        A área é derivada da largura e da altura; a tela apenas exibe o valor.
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/*
            SPEC GRAF-UX-COM-B1-IMP-01 (W1): a entrada contextual `?item=<id>` não
            mistura mais "o que já existe" com "o que vou criar". As duas ações são
            explícitas e o formulário só aparece na ação escolhida.
          */}
          {mode === 'create' ? (
            <div>
              <Tabs
                items={CREATE_VIEW_TABS}
                activeKey={createView}
                onChange={(next: CreateView) => setCreateView(next)}
                ariaLabel="Configurações salvas e novo preenchimento"
              />

              <div id="configuration-create-view-panel" style={{ marginTop: '16px' }}>
                {createView === 'saved' ? (
                  <SavedItemConfigurationsPanel
                    drafts={drafts}
                    isLoading={isLoadingDrafts}
                    error={draftsError}
                    onRetry={handleRetryDrafts}
                    onRequestNewConfiguration={() => setCreateView('new')}
                  />
                ) : (
                  /*
                    P-W1-02: com a criação já bloqueada (`creationBlock`), o aviso
                    genérico da aba repetia o motivo em outro lugar da tela. Aqui ele
                    só aparece quando há o que classificar: rascunhos existentes.
                  */
                  creationBlock === null ? (
                    <div className="alert alert-info" id="new-configuration-notice">
                      <span>{existingConfigurationsNotice(drafts.length)}</span>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          ) : null}

          {/* W1: o formulário pertence à ação "Preencher nova" (ou à edição). */}
          {mode === 'edit' || createView === 'new' ? (
            <form className="form-card" onSubmit={handleSubmit} noValidate>
              <div className="form-card-header">
                <div>
                  <h3>Medidas e características</h3>
                  <p>
                    Tudo o que é gravado nesta tela é dado de entrada: nenhum custo ou preço é
                    calculado aqui.
                  </p>
                </div>
              </div>

              <div className="form-card-body">
                <div className="form-grid">
                  <div className={`form-group${fieldErrors.width_m ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="configuration-width">
                      Largura (m)
                    </label>
                    <input
                      id="configuration-width"
                      className="form-input"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={widthInput}
                      disabled={!canSave}
                      onChange={(event) => {
                        setWidthInput(event.target.value);
                        clearFieldError('width_m');
                        clearSaveFailure();
                      }}
                    />
                    <div className="form-hint">
                      Decimal com até 4 casas (ex.: 0.9000), sem separador de milhar. Em
                      branco, a medida fica não informada.
                    </div>
                    {fieldErrors.width_m ? <div className="form-error">{fieldErrors.width_m}</div> : null}
                  </div>

                  <div className={`form-group${fieldErrors.height_m ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="configuration-height">
                      Altura (m)
                    </label>
                    <input
                      id="configuration-height"
                      className="form-input"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={heightInput}
                      disabled={!canSave}
                      onChange={(event) => {
                        setHeightInput(event.target.value);
                        clearFieldError('height_m');
                        clearSaveFailure();
                      }}
                    />
                    <div className="form-hint">
                      Mesma escala da largura. A área em m² é calculada pelo servidor.
                    </div>
                    {fieldErrors.height_m ? <div className="form-error">{fieldErrors.height_m}</div> : null}
                  </div>

                  {attributes.length === 0 ? (
                    <div className="form-group full-width">
                      <span className="form-label">Características do item</span>
                      <div className="form-hint">
                        Este item não tem características cadastradas no catálogo: a
                        configuração guarda apenas as medidas.
                      </div>
                    </div>
                  ) : null}

                  {attributes.map((attribute) => (
                    <AttributeField
                      key={attribute.id}
                      attribute={attribute}
                      value={values[attribute.id] ?? ''}
                      error={fieldErrors[attributeErrorKey(attribute.id)] ?? null}
                      disabled={!canSave}
                      onChange={(value) => handleValueChange(attribute.id, value)}
                    />
                  ))}
                </div>

                <div className="form-group-actions">
                  <button type="submit" className="btn btn-primary" disabled={!canSave || isSaving}>
                    {isSaving
                      ? 'Salvando...'
                      : mode === 'create'
                        ? 'Criar rascunho'
                        : 'Salvar rascunho'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={isSaving}
                    onClick={() => router.push('/catalogo')}
                  >
                    Cancelar
                  </button>
                </div>

                {/*
                  W2 (§2.3): a frase é a mesma do selo, escrita no lugar onde o
                  usuário decide salvar — gravar dado de entrada **não** recalcula
                  custo. `SAVE_ONLY_DATA_NOTE` vem de `lib/itemConfiguration.ts`.
                */}
                <div className="form-hint" id="configuration-save-state-hint">
                  {saveState.hint}
                  {' '}
                  {SAVE_ONLY_DATA_NOTE}
                </div>

                {mode === 'create' && !permissions.create ? (
                  <div className="form-hint">
                    Seu perfil não tem permissão para criar configurações
                    (<code>commercial.configurations.create</code>).
                  </div>
                ) : null}

                {mode === 'edit' && !permissions.update ? (
                  <div className="form-hint">
                    Seu perfil não tem permissão para alterar configurações
                    (<code>commercial.configurations.update</code>).
                  </div>
                ) : null}
              </div>
            </form>
          ) : null}

          {isReadOnly && configuration ? (
            <div className="form-card">
              <div className="form-card-header">
                <div>
                  <h3>Valores salvos</h3>
                  <p>Leitura da configuração como o servidor devolveu — sem edição nesta tela.</p>
                </div>
              </div>

              <div className="form-card-body">
                <div className="form-grid">
                  <div className="form-group">
                    <span className="form-label">Medidas</span>
                    <div>{formatConfigurationMeasures(configuration)}</div>
                  </div>

                  <div className="form-group">
                    <span className="form-label">Área (m²)</span>
                    <div>{formatConfigurationArea(configuration.area_m2)}</div>
                  </div>

                  {configuration.choices.length === 0 ? (
                    <div className="form-group full-width">
                      <span className="form-label">Características</span>
                      <div className="form-hint">
                        Nenhuma característica preenchida neste rascunho.
                      </div>
                    </div>
                  ) : null}

                  {configuration.choices.map((choice) => (
                    <div className="form-group" key={choice.id}>
                      <span className="form-label">
                        {choice.attribute ?? `Característica ${choice.catalog_item_attribute_id}`}
                      </span>
                      <div>{configurationChoiceLabel(choice)}</div>
                      <div className="form-hint">
                        {choice.value_type_label
                          ?? (choice.value_type
                            ? configurationValueTypeLabel(choice.value_type)
                            : '—')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

        </div>{/* /config-workspace-main */}

        {configuration ? (
          <aside
            className="config-workspace-aside"
            id="configuration-cost-aside"
            aria-label="Leitura de custo"
          >
            {/*
              GRAF-COM-B1-F7-H3 (`CB1-E07`): a prévia é leitura pura do motor —
              ao lado do formulário porque responde "quanto custa" enquanto os
              dados de entrada são digitados.

              W2: `contextKey` é o **estado atual** do formulário. O painel guarda
              a chave do instante da consulta; quando as duas divergem ele anuncia
              "resultado anterior" e espera o próximo clique. Nada recalcula
              sozinho — §2.3 e o contrato `POST .../preview` (§5.4).
            */}
            <ItemConfigurationPreviewPanel
              configuration={configuration}
              item={item}
              canPreview={permissions.update}
              contextKey={previewContextKey}
            />
          </aside>
        ) : null}
      </div>{/* /config-workspace */}

      {/*
        F4 (`CB1-E10`): a manutenção das regras de custo fica **abaixo** das duas
        colunas, com o componente e o contrato originais. O atalho do cabeçalho
        ancora neste `id`.
      */}
      {configuration ? (
        <div id="configuration-cost-rules">
          <ItemCostRulesSection
            item={item}
            configuration={configuration}
            onNotify={(message) => {
              setSuccessMessage(message);
              /*
                W2: uma regra nova muda o custo sem mudar o formulário. Sem isso a
                prévia continuaria dizendo "atual" com a conta antiga.
              */
              setCostRulesVersion((current) => current + 1);
            }}
          />
        </div>
      ) : null}

      {/*
        `CB1-E08`: a confirmação mora aqui, e não em `window.confirm`, porque
        promete exatamente dois fatos — nasce um rascunho **novo** e a origem não
        muda. O texto vem de `lib/itemConfiguration.ts` (`P-B1-19`).
      */}
      {isCopyDialogOpen && configuration !== null ? (
        <AlertDialog
          type="warning"
          title={COPY_ACTION_LABEL}
          message={configurationCopyConfirmation(configuration)}
          confirmText={COPY_ACTION_LABEL}
          cancelText="Cancelar"
          onClose={() => setIsCopyDialogOpen(false)}
          onConfirm={() => void handleCopy()}
        />
      ) : null}
    </>
  );
}

type AttributeFieldProps = {
  attribute: ConfigurationAttribute;
  value: string;
  error: string | null;
  disabled: boolean;
  onChange: (value: string) => void;
};

/**
 * Um controle por `value_type` do catálogo. `single_select` envia o `id` da
 * opção e `boolean` envia `true`/`false`; texto e número vão como texto e são
 * convertidos no construtor do payload.
 */
function AttributeField({ attribute, value, error, disabled, onChange }: AttributeFieldProps) {
  const controlId = `configuration-choice-${attribute.id}`;
  const requiredMark = attribute.is_required ? <span className="req">*</span> : null;
  const hintSuffix = attribute.is_required ? 'obrigatória' : 'opcional';

  return (
    <div className={`form-group${error ? ' has-error' : ''}`}>
      <label className="form-label" htmlFor={controlId}>
        {attribute.name}
        {requiredMark}
      </label>

      {attribute.value_type === 'single_select' ? (
        <select
          id={controlId}
          className="form-select"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Selecione...</option>
          {attribute.options.map((option) => (
            <option key={option.id} value={String(option.id)}>
              {option.value}
            </option>
          ))}
        </select>
      ) : attribute.value_type === 'boolean' ? (
        <select
          id={controlId}
          className="form-select"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Selecione...</option>
          <option value="true">Sim</option>
          <option value="false">Não</option>
        </select>
      ) : (
        <input
          id={controlId}
          className="form-input"
          type="text"
          inputMode={attribute.value_type === 'number' ? 'decimal' : 'text'}
          autoComplete="off"
          maxLength={attribute.value_type === 'text' ? MAX_TEXT_LENGTH : undefined}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}

      <div className="form-hint">
        {attribute.value_type_label ?? configurationValueTypeLabel(attribute.value_type)}
        {' · '}
        {hintSuffix}
      </div>

      {error ? <div className="form-error">{error}</div> : null}
    </div>
  );
}



/**
 * FIX-02-A/C — aviso do item inelegível. Um só componente para os dois lugares
 * em que a condição aparece (tela bloqueada e formulário de item com 2+ versões
 * ativas), para que texto, instrução e ações não divirjam.
 *
 * O aviso **nomeia** a condição (`data-eligibility-reason`), repete a regra
 * contratual e diz o que fazer. As ações são só navegação: nenhuma cria ficha,
 * nenhuma ativa versão e nenhuma grava — e ação que o perfil não pode executar
 * simplesmente não é oferecida.
 */
function EligibilityNoticeCard({
  notice,
  itemId,
  access,
}: {
  notice: ConfigurationEligibilityNotice;
  itemId: number | null;
  access: ConfigurationSheetAccess;
}) {
  const router = useRouter();
  const actions = configurationEligibilityActions(notice, itemId, access);

  /** Condições que só se resolvem em Fichas técnicas. */
  const fixedInSheets = notice.reason === 'item_without_technical_sheet'
    || notice.reason === 'item_without_active_version'
    || notice.reason === 'item_multiple_active_versions'
    || notice.reason === 'eligibility_undetermined';

  return (
    <div
      className="alert alert-warning"
      id="configuration-eligibility-notice"
      data-eligibility-reason={notice.reason}
      role="status"
      aria-live="polite"
    >
      <ExclamationTriangleIcon aria-hidden="true" />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', flex: 1 }}>
        <strong id="configuration-eligibility-title">{notice.title}</strong>

        <span id="configuration-eligibility-message">{notice.message}</span>

        <span id="configuration-eligibility-guidance">{notice.guidance}</span>

        {fixedInSheets && !access.view ? (
          <span id="configuration-eligibility-permission-note">
            Seu perfil não tem acesso a Fichas técnicas. Peça a quem tem esse acesso para
            resolver a ficha deste item.
          </span>
        ) : null}

        <div className="form-group-actions" id="configuration-eligibility-actions">
          {actions.map((action) => (
            <button
              key={action.key}
              type="button"
              className={`btn btn-sm ${action.key === 'create-sheet' ? 'btn-primary' : 'btn-secondary'}`}
              id={`configuration-eligibility-action-${action.key}`}
              onClick={() => router.push(action.href)}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

