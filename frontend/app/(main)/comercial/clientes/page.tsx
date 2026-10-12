'use client'

import type { CSSProperties, FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import {
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import { useRouter } from 'next/navigation'
import clientService, { type Client } from '@/services/clientService'
import clientSegmentService, { type ClientSegment } from '@/services/clientSegmentService'
import ClientCnpjLookupField from '@/components/clients/CnpjLookupField'
import AlertDialog from '@/components/ui/AlertDialog'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import LoadingOverlay from '@/components/ui/LoadingOverlay'
import PageHeader from '@/components/layout/PageHeader'
import styles from './ClientesKanban.module.css'

type ClientStatus =
  | 'prospeccao'
  | 'em_negociacao'
  | 'fechado'
  | 'em_implantacao'
  | 'implantado'
  | 'sem_interesse'
  | 'cancelado'

type RegistrationType = 'simple' | 'group'

type ColumnConfig = {
  id: ClientStatus
  label: string
  tone: 'blue' | 'amber' | 'green' | 'teal' | 'slate' | 'red'
  description: string
}

type NewClientFormState = {
  name: string
  registration_type: RegistrationType
  cnpj: string
  razao_social: string
  nome_fantasia: string
  segment_id: string
  notes: string
  status: ClientStatus
}

const KANBAN_COLUMNS: ColumnConfig[] = [
  { id: 'prospeccao', label: 'Prospecção', tone: 'blue', description: 'Entrada comercial e qualificação inicial.' },
  { id: 'em_negociacao', label: 'Em negociação', tone: 'amber', description: 'Clientes com proposta em andamento.' },
  { id: 'fechado', label: 'Fechado', tone: 'green', description: 'Fechamento comercial confirmado pela proposta.' },
  { id: 'em_implantacao', label: 'Em implantação', tone: 'teal', description: 'Clientes em início operacional.' },
  { id: 'implantado', label: 'Implantado', tone: 'green', description: 'Operação estabilizada e implantada.' },
  { id: 'sem_interesse', label: 'Sem interesse', tone: 'slate', description: 'Encerramentos sem conversão.' },
  { id: 'cancelado', label: 'Cancelado', tone: 'red', description: 'Cancelamentos de processo ou relação.' },
]

const initialClientFormState = (): NewClientFormState => ({
  name: '',
  registration_type: 'simple',
  cnpj: '',
  razao_social: '',
  nome_fantasia: '',
  segment_id: '',
  notes: '',
  status: 'prospeccao',
})

export default function ClientesPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [clients, setClients] = useState<Client[]>([])
  const [segments, setSegments] = useState<ClientSegment[]>([])
  const [search, setSearch] = useState('')
  const [columnSearch, setColumnSearch] = useState<Record<ClientStatus, string>>({
    prospeccao: '',
    em_negociacao: '',
    fechado: '',
    em_implantacao: '',
    implantado: '',
    sem_interesse: '',
    cancelado: '',
  })
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ total: 0, last_page: 1 })
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showNameHelp, setShowNameHelp] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isNavigatingToClient, setIsNavigatingToClient] = useState(false)
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [newClient, setNewClient] = useState<NewClientFormState>(initialClientFormState())

  const loadSegments = async () => {
    try {
      const data = await clientSegmentService.list()
      setSegments(data)
    } catch (error) {
      console.error('Error loading segments', error)
    }
  }

  const loadClients = async () => {
    setLoading(true)
    try {
      const response = await clientService.list({
        search,
        page,
        per_page: 50,
      })

      setClients(response.data.data)
      setMeta({
        total: response.data.meta.total,
        last_page: response.data.meta.last_page,
      })
    } catch (error) {
      console.error('Error loading clients', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSegments()
  }, [])

  useEffect(() => {
    void loadClients()
  }, [search, page])

  const groupedClients = useMemo(() => {
    const initialGroups = Object.fromEntries(
      KANBAN_COLUMNS.map((column) => [column.id, [] as Client[]]),
    ) as Record<ClientStatus, Client[]>

    for (const client of clients) {
      const status = normalizeStatus(client.status)
      if (status) {
        initialGroups[status].push(client)
      }
    }

    return initialGroups
  }, [clients])

  const visibleCounts = useMemo(
    () =>
      Object.fromEntries(
        KANBAN_COLUMNS.map((column) => [column.id, groupedClients[column.id].length]),
      ) as Record<ClientStatus, number>,
    [groupedClients],
  )

  const visibleClients = useMemo(
    () => KANBAN_COLUMNS.flatMap((column) => groupedClients[column.id]),
    [groupedClients],
  )

  const commercialSummary = useMemo(
    () => [
      {
        label: 'No pipeline',
        value: String(visibleCounts.prospeccao ?? 0),
        helper: 'Clientes em prospecção inicial.',
        tone: 'blue',
      },
      {
        label: 'Em negociação',
        value: String(visibleCounts.em_negociacao ?? 0),
        helper: 'Propostas em andamento.',
        tone: 'amber',
      },
      {
        label: 'Fechados',
        value: String(visibleCounts.fechado ?? 0),
        helper: 'Fechamento comercial confirmado.',
        tone: 'green',
      },
      {
        label: 'Em implantação',
        value: String((visibleCounts.em_implantacao ?? 0) + (visibleCounts.implantado ?? 0)),
        helper: 'Clientes em ativação ou operação.',
        tone: 'teal',
      },
      {
        label: 'Encerrados',
        value: String((visibleCounts.sem_interesse ?? 0) + (visibleCounts.cancelado ?? 0)),
        helper: 'Sem interesse ou cancelados.',
        tone: 'slate',
      },
    ],
    [visibleClients, visibleCounts],
  )

  const handleCreateClient = async (event: FormEvent) => {
    event.preventDefault()
    if (!newClient.name) return

    setIsSubmitting(true)
    try {
      await clientService.create({
        ...newClient,
        segment_id: newClient.segment_id ? parseInt(newClient.segment_id, 10) : undefined,
      })

      setSuccessMessage(
        newClient.registration_type === 'group'
          ? 'Grupo comercial criado com sucesso!'
          : 'Cliente comercial criado com sucesso!',
      )
      setShowCreateModal(false)
      setNewClient(initialClientFormState())
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao criar cliente'
      setErrorMessage(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteClient = async () => {
    if (!clientToDelete) return

    try {
      await clientService.delete(clientToDelete.id)
      setClientToDelete(null)
      void loadClients()
    } catch (error: any) {
      setErrorMessage(error.response?.data?.message || 'Erro ao remover cliente')
    }
  }

  const handleCloseSuccess = () => {
    setSuccessMessage(null)
    void loadClients()
  }

  const handleEditClient = (clientId: number) => {
    setIsNavigatingToClient(true)
    router.push(`/comercial/clientes/${clientId}`)
  }

  return (
    <>
      {isNavigatingToClient ? <LoadingOverlay /> : null}
      <div className={styles.kanbanPage}>
        <div className={styles.topSection}>
          <PageHeader
            title="Módulo de Clientes"
            subtitle="Acompanhe o pipeline comercial e gerencie os clientes em uma única visão."
            breadcrumb={['Comercial', 'Clientes']}
            actions={(
              <Button onClick={() => setShowCreateModal(true)}>
                <PlusIcon style={{ width: 18, height: 18 }} />
                Novo cadastro comercial
              </Button>
            )}
          />

          <section className={styles.summaryGrid}>
            {commercialSummary.map((item) => (
              <article key={item.label} className={`${styles.summaryCard} ${styles[`summaryCard${item.tone}`]}`}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <small>{item.helper}</small>
              </article>
            ))}
          </section>

          <div className={styles.toolbarCard}>
            <div className={styles.toolbar}>
              <div className={styles.searchBox}>
                <MagnifyingGlassIcon style={{ width: 16, height: 16 }} />
                <input
                  className={styles.searchInput}
                  type="text"
                  placeholder="Buscar por nome ou identificação do cliente..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setPage(1)
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className={styles.boardSection}>
          <div className={styles.boardViewport}>
            <div className={styles.boardScroller}>
              <div className={styles.board}>
                {KANBAN_COLUMNS.map((column) => {
                  const items = groupedClients[column.id].filter((client) =>
                    matchesColumnSearch(client, columnSearch[column.id]),
                  )

                  return (
                    <section key={column.id} className={styles.column}>
                      <div className={styles.columnTop}>
                        <div className={styles.columnSearchWrap}>
                          <div className={`${styles.columnSearchBox} search-box`}>
                            <MagnifyingGlassIcon style={{ width: 14, height: 14 }} />
                            <input
                              type="text"
                              placeholder={`Buscar em ${column.label.toLowerCase()}...`}
                              value={columnSearch[column.id]}
                              onChange={(event) =>
                                setColumnSearch((current) => ({
                                  ...current,
                                  [column.id]: event.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>

                        <header className={styles.columnHeader}>
                          <div className={styles.columnHeading}>
                            <span className={`${styles.columnDot} ${styles[`dot${column.tone}`]}`} />
                            <div>
                              <span className={styles.columnLabel}>{column.label}</span>
                              <p className={styles.columnDescription}>{column.description}</p>
                            </div>
                          </div>
                          <span className={styles.columnCount}>{visibleCounts[column.id]}</span>
                        </header>
                      </div>

                      <div className={styles.columnBody}>
                        {loading ? (
                          <div className={styles.columnState}>Carregando clientes...</div>
                        ) : items.length === 0 ? (
                          <div className={styles.emptyState}>
                            <InboxIcon className={styles.emptyIcon} />
                            <span>Nenhum registro nesta etapa.</span>
                          </div>
                        ) : (
                          items.map((client) => (
                            <article key={client.id} className={styles.clientCard}>
                              <div className={styles.cardContent}>
                                <div className={styles.cardMetaRow}>
                                  <span className={styles.modePill}>
                                    {client.registration_type === 'group' ? 'Grupo' : 'Cliente'}
                                  </span>
                                </div>

                                <h3 className={styles.clientName}>{client.name}</h3>
                                <p className={styles.clientCnpj}>{client.cnpj || 'CNPJ nao informado'}</p>

                                <div className={styles.cardBadges}>
                                  <Badge variant="info">{client.segment?.name || 'Sem segmento'}</Badge>
                                  {client.group?.name ? (
                                    <Badge variant="default">Grupo: {client.group.name}</Badge>
                                  ) : null}
                                </div>
                              </div>

                              <div className={styles.cardFooter}>
                                <span className={styles.clientDate}>{formatClientDate(client)}</span>
                                <div className={styles.cardActions}>
                                  <Button
                                    size="icon"
                                    variant="secondary"
                                    className={styles.editButton}
                                    title="Editar"
                                    onClick={() => handleEditClient(client.id)}
                                  >
                                    <PencilSquareIcon style={{ width: 16, height: 16 }} />
                                  </Button>
                                </div>
                              </div>
                            </article>
                          ))
                        )}
                      </div>
                    </section>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`modal-backdrop ${styles.clientModalBackdrop} ${showCreateModal ? 'show' : ''}`}>
        <div className="modal modal-lg client-create-modal">
          <div className="modal-header">
            <div className={styles.modalHeading}>
              <span className={styles.modalHeadingAccent} aria-hidden="true" />
              <h3>Novo Cliente</h3>
            </div>
            <button type="button" onClick={() => setShowCreateModal(false)} className="modal-close" aria-label="Fechar">
              <XMarkIcon style={{ width: 20, height: 20 }} />
            </button>
          </div>

          <form onSubmit={handleCreateClient}>
            <div className="modal-body">
              <div className={styles.createGrid}>
                <div className={styles.createBlock}>
                  <label className={`form-label ${styles.labelWithHelp}`}>
                    <span>Nome do cliente ou nome do grupo <span className="req">*</span></span>
                    <button
                      type="button"
                      className={styles.helpButton}
                      aria-label="Ajuda sobre nome do cliente ou grupo"
                      aria-expanded={showNameHelp}
                      onClick={() => setShowNameHelp((prev) => !prev)}
                    >
                      ?
                    </button>
                  </label>
                  {showNameHelp ? (
                    <div className={styles.helpText}>
                      Cliente único: uma empresa ou unidade só. Ex.: Padaria Silva.
                      <br />
                      Grupo: conjunto com mais de uma unidade ou operação. Ex.: Rede Silva.
                    </div>
                  ) : null}
                  <input
                    required
                    type="text"
                    className="form-input"
                    placeholder="Digite o nome do cliente ou do grupo"
                    value={newClient.name}
                    onChange={(event) => setNewClient((prev) => ({ ...prev, name: event.target.value }))}
                  />
                </div>

                <div className={styles.createBlock}>
                  <label className="form-label">Segmento</label>
                  <select
                    className="form-select"
                    value={newClient.segment_id}
                    onChange={(event) => setNewClient((prev) => ({ ...prev, segment_id: event.target.value }))}
                  >
                    <option value="">Selecione um segmento</option>
                    {segments.map((segment) => (
                      <option key={segment.id} value={segment.id}>
                        {segment.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={`${styles.createBlock} ${styles.fullWidth}`}>
                  <ClientCnpjLookupField
                    value={newClient.cnpj}
                    onChange={(value) => setNewClient((prev) => ({ ...prev, cnpj: value }))}
                    onLookup={(data) =>
                      setNewClient((prev) => ({
                        ...prev,
                        razao_social: data.razao_social,
                        nome_fantasia: data.nome_fantasia,
                      }))
                    }
                  />
                </div>

                <div className={styles.createBlock}>
                  <label className="form-label">Razão social</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newClient.razao_social}
                    onChange={(event) => setNewClient((prev) => ({ ...prev, razao_social: event.target.value }))}
                  />
                </div>

                <div className={styles.createBlock}>
                  <label className="form-label">Nome fantasia</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newClient.nome_fantasia}
                    onChange={(event) => setNewClient((prev) => ({ ...prev, nome_fantasia: event.target.value }))}
                  />
                </div>

                <div className={`${styles.createBlock} ${styles.fullWidth}`}>
                  <label className="form-label">Observações iniciais</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={newClient.notes}
                    onChange={(event) => setNewClient((prev) => ({ ...prev, notes: event.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer client-create-modal-footer">
              <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Salvando...' : 'Salvar'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {successMessage ? (
        <AlertDialog type="success" title="Sucesso" message={successMessage} onClose={handleCloseSuccess} />
      ) : null}

      {errorMessage ? (
        <AlertDialog type="error" title="Erro" message={errorMessage} onClose={() => setErrorMessage(null)} />
      ) : null}

      {clientToDelete ? (
        <AlertDialog
          type="warning"
          title="Excluir Cliente"
          message={`Tem certeza que deseja excluir o registro "${clientToDelete.name}"? Esta ação não pode ser desfeita.`}
          onConfirm={handleDeleteClient}
          onClose={() => setClientToDelete(null)}
        />
      ) : null}
    </>
  )
}

function normalizeStatus(status?: string | null): ClientStatus | null {
  const normalized = status?.toLowerCase().trim()
  if (!normalized) return null

  const statusAliases: Record<string, ClientStatus> = {
    prospeccao: 'prospeccao',
    prospeccao_inicial: 'prospeccao',
    lead: 'prospeccao',
    em_negociacao: 'em_negociacao',
    negociacao: 'em_negociacao',
    contatado: 'em_negociacao',
    fechado: 'fechado',
    contrato_fechado: 'fechado',
    ativo: 'fechado',
    em_implantacao: 'em_implantacao',
    implantacao: 'em_implantacao',
    implantado: 'implantado',
    sem_interesse: 'sem_interesse',
    inativo: 'sem_interesse',
    cancelado: 'cancelado',
  }

  const resolvedStatus = statusAliases[normalized]
  return KANBAN_COLUMNS.some((column) => column.id === resolvedStatus) ? resolvedStatus : null
}

function formatClientDate(client: Client): string {
  if (client.updated_at) return `Atualizado ${formatShortDate(client.updated_at)}`
  if (client.created_at) return `Criado ${formatShortDate(client.created_at)}`
  return 'Data indisponível'
}

function formatShortDate(value?: string | null): string {
  if (!value) return '--/--'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--/--'

  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  })
}

function matchesColumnSearch(client: Client, search: string): boolean {
  const query = normalizeText(search)
  if (!query) return true

  const haystack = normalizeText([
    client.name,
    client.cnpj,
    client.razao_social,
    client.nome_fantasia,
    client.group?.name,
    client.segment?.name,
  ].filter(Boolean).join(' '))

  return haystack.includes(query)
}

function normalizeText(value?: string | null): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function InboxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M4 13.5V6.75A1.75 1.75 0 0 1 5.75 5h12.5A1.75 1.75 0 0 1 20 6.75v6.75" />
      <path d="M4 13.5h3.7c.58 0 1.13.28 1.47.76l.62.87c.34.48.89.77 1.47.77h1.48c.58 0 1.13-.29 1.47-.77l.62-.87c.34-.48.89-.76 1.47-.76H20" />
      <path d="M4 13.5v3.75A1.75 1.75 0 0 0 5.75 19h12.5A1.75 1.75 0 0 0 20 17.25V13.5" />
    </svg>
  )
}

function XMarkIcon({ style }: { style?: CSSProperties }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
    </svg>
  )
}
