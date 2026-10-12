'use client'



import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  BuildingOfficeIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  EyeIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import AuditFooter from '@/components/shared/AuditFooter'
import Loading from '@/components/feedback/Loading'
import PageHeader from '@/components/layout/PageHeader'
import CnpjLookupField from '@/components/clients/CnpjLookupField'
import CepLookupField from '@/components/clients/CepLookupField'
import AlertDialog from '@/components/ui/AlertDialog'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import DataGrid, { type DataGridColumn, type DataGridFilter } from '@/components/ui/DataGrid'
import IconActionButton from '@/components/ui/IconActionButton'
import SectionHeader from '@/components/ui/SectionHeader'
import Tabs, { type TabsItem } from '@/components/ui/Tabs'
import StatusBadge from '@/components/shared/StatusBadge'
import ServiceCardBuilder from '@/components/proposals/ServiceCardBuilder'
import type { ProposalBuilderItem } from '@/components/proposals/types'
import clientService, { type Client } from '@/services/clientService'
import clientContactService, { type ClientContact } from '@/services/clientContactService'
import clientOccurrenceService, { type ClientOccurrence, type ClientOccurrencePayload } from '@/services/clientOccurrenceService'
import proposalService, { type Proposal } from '@/services/proposalService'
import clientSegmentService, { type ClientSegment } from '@/services/clientSegmentService'
import clientContractService, {
  type ClientContract,
  type ClientContractPayload,
} from '@/services/clientContractService'
import companyDocumentService, { type CompanyDocumentData } from '@/services/companyDocumentService'

import serviceCatalogService from '@/services/serviceCatalogService'
import type { CompanyServiceCatalogItem } from '@/services/serviceCatalogService'
import { useLayout } from '@/hooks/useLayout'
import { formatCurrencyMask, numberToCurrencyMask, parseCurrencyMask } from '@/components/proposals/utils'
import styles from './ClientDetailPage.module.css'

type ClientStatus =
  | 'prospeccao'
  | 'em_negociacao'
  | 'fechado'
  | 'em_implantacao'
  | 'implantado'
  | 'sem_interesse'
  | 'cancelado'

type ProposalStatus =
  | 'em_analise'
  | 'fechada'
  | 'cancelada'
  | 'sem_interesse'

type ContractStatus = 'em_implantacao' | 'paused' | 'active' | 'ended'
type ContractCategory = 'fixed_contract' | 'contract_addendum' | 'extra_service_period'
type LinkedCompanyOption = {
  company_id: number
  name: string
}

const PROPOSAL_STATUS_OPTIONS: Array<{ value: ProposalStatus; label: string }> = [
  { value: 'em_analise', label: 'Em Negociação' },
  { value: 'fechada', label: 'Fechada' },
  { value: 'cancelada', label: 'Cancelada' },
  { value: 'sem_interesse', label: 'Sem Interesse' },
]

const CONTRACT_STATUS_OPTIONS: Array<{ value: ContractStatus; label: string }> = [
  { value: 'em_implantacao', label: 'Em Implantação' },
  { value: 'paused', label: 'Pausado' },
  { value: 'active', label: 'Ativo' },
  { value: 'ended', label: 'Encerrado' },
]

const CONTRACT_CATEGORY_OPTIONS: Array<{ value: ContractCategory; label: string }> = [
  { value: 'fixed_contract', label: 'Contrato Fixo' },
  { value: 'contract_addendum', label: 'Aditivo de Contrato' },
  { value: 'extra_service_period', label: 'Servico Extra Curto Periodo' },
]

const OCCURRENCE_TYPE_OPTIONS = [
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'proposal', label: 'Proposta' },
  { value: 'meeting', label: 'Reunião' },
  { value: 'closing', label: 'Fechamento' },
  { value: 'implantation', label: 'Implantação' },
  { value: 'sem_interesse', label: 'Sem Interesse' },
] as const

const UF_OPTIONS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
  'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
  'SP', 'SE', 'TO',
]

const formatDateInput = (value?: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().split('T')[0]
}

const formatDateTimeLocalInput = (value?: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

const splitDateTimeLocalInput = (value?: string | null) => {
  const formatted = formatDateTimeLocalInput(value)

  if (!formatted) {
    return { date: '', time: '' }
  }

  const [date, time] = formatted.split('T')

  return {
    date: date || '',
    time: time || '',
  }
}

const formatCurrency = (value?: number | null) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0)

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 11)

  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

const normalizeLookupText = (value?: string | null) =>
  (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const formatProposalGridDate = (proposal: Proposal) => {
  return proposal.validity_date
    ? `Válida até ${new Date(proposal.validity_date).toLocaleDateString('pt-BR')}`
    : '—'
}

const formatLinkedProposalLabel = (
  proposal?: { id: number } | null,
  closedAt?: string | null,
) => {
  if (!proposal?.id) return 'Manual'
  const suffix = closedAt ? ` - ${new Date(closedAt).toLocaleDateString('pt-BR')}` : ''
  return `#${proposal.id}${suffix}`
}

const formatContractStatusLabel = (status?: string | null) => {
  const normalized = (status || '').toLowerCase()
  return CONTRACT_STATUS_OPTIONS.find((option) => option.value === normalized)?.label || status || '—'
}

const resolveContractBadgeClass = (status?: string | null) => {
  const normalized = (status || '').toLowerCase()
  if (normalized === 'ended') return 'badge badge-inactive'
  if (normalized === 'paused' || normalized === 'em_implantacao') return 'badge badge-warning'
  return 'badge badge-active'
}

const resolveContractBadgeVariant = (
  status?: string | null,
): 'success' | 'warning' | 'danger' | 'info' | 'default' => {
  const normalized = (status || '').toLowerCase()
  if (normalized === 'ended') return 'default'
  if (normalized === 'paused' || normalized === 'em_implantacao') return 'warning'
  return 'success'
}

const CLIENT_STATUS_PRESENTATION: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'default' }
> = {
  prospeccao: { label: 'Prospecção', variant: 'warning' },
  em_negociacao: { label: 'Em Negociação', variant: 'warning' },
  fechado: { label: 'Fechado', variant: 'success' },
  contrato_fechado: { label: 'Contrato fechado', variant: 'success' },
  em_implantacao: { label: 'Em Implantação', variant: 'warning' },
  implantado: { label: 'Implantado', variant: 'success' },
  sem_interesse: { label: 'Sem Interesse', variant: 'danger' },
  cancelado: { label: 'Cancelado', variant: 'danger' },
}

const getClientStatusPresentation = (status?: string | null) => {
  const normalizedStatus = (status || '').toLowerCase()
  const mapped = CLIENT_STATUS_PRESENTATION[normalizedStatus]

  if (mapped) {
    return mapped
  }

  const fallbackLabel = status
    ? status
        .replace(/_/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (character) => character.toUpperCase())
    : 'Status'

  return {
    label: fallbackLabel,
    variant: 'default' as const,
  }
}

const formatClientStatusLabel = (status?: string | null) => getClientStatusPresentation(status).label

const getClientStatusBadgeVariant = (status?: string | null) => getClientStatusPresentation(status).variant

const getCommercialBadgeVariant = (registrationType?: string | null): 'info' | 'default' =>
  registrationType === 'group' ? 'default' : 'info'

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.errors
    ? Object.values(error.response.data.errors).flat().join(' ')
    : error?.response?.data?.message || fallback

const overviewPanelStyle = {
  padding: '18px',
  borderRadius: '18px',
  border: '1px solid var(--border-light)',
  background: 'linear-gradient(180deg, #ffffff 0%, #f8fbff 100%)',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
} as const

const overviewLabelStyle = {
  display: 'block',
  color: 'var(--text-secondary)',
  fontSize: '11px',
  fontWeight: 800,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  marginBottom: '10px',
} as const

const overviewValueStyle = {
  display: 'block',
  color: 'var(--text-primary)',
  fontSize: '18px',
  lineHeight: 1.25,
} as const

const overviewHelperStyle = {
  margin: '10px 0 0',
  color: 'var(--text-secondary)',
  fontSize: '13px',
  lineHeight: 1.45,
} as const

const sectionHeaderRowStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
} as const

const dataTableMutedTextStyle = {
  color: '#667085',
  fontSize: '13px',
} as const

const dataTablePrimaryTextStyle = {
  color: '#1d2939',
  fontSize: '15px',
  fontWeight: 700,
  lineHeight: 1.35,
} as const

const resolveOccurrenceTitle = (type?: string | null) =>
  OCCURRENCE_TYPE_OPTIONS.find((option) => option.value === type)?.label || 'Ocorrência comercial'

const formatOccurrenceCreatedAt = (value?: string | null) => {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('pt-BR')
}

const formatOccurrenceReminderLabel = (value?: string | null) => {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

const formatDateLabel = (value?: string | null) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

export default function ClientDetailPage() {
  const router = useRouter()
  const { clientId } = useParams()
  const { showToast } = useLayout()
  const id = Number(clientId)

  const [loading, setLoading] = useState(true)
  const [client, setClient] = useState<Client | null>(null)
  const [segments, setSegments] = useState<ClientSegment[]>([])
  const [availableServices, setAvailableServices] = useState<CompanyServiceCatalogItem[]>([])
  const [companyDocuments, setCompanyDocuments] = useState<CompanyDocumentData[]>([])
  const [linkedCompanies, setLinkedCompanies] = useState<LinkedCompanyOption[]>([])
  const [activeTab, setActiveTab] = useState<'visao' | 'dados' | 'ocorrencias' | 'contatos' | 'propostas' | 'contratos'>('visao')
  const [isSavingClient, setIsSavingClient] = useState(false)
  const [editForm, setEditForm] = useState<Partial<Client>>({})

  const [contacts, setContacts] = useState<ClientContact[]>([])
  const [occurrences, setOccurrences] = useState<ClientOccurrence[]>([])
  const [showOccurrenceModal, setShowOccurrenceModal] = useState(false)
  const [isSavingOccurrence, setIsSavingOccurrence] = useState(false)
  const [editingOccurrence, setEditingOccurrence] = useState<Partial<ClientOccurrence> | null>(null)
  const [occurrenceReminderEnabled, setOccurrenceReminderEnabled] = useState(false)
  const [occurrenceReminderDate, setOccurrenceReminderDate] = useState('')
  const [occurrenceReminderTime, setOccurrenceReminderTime] = useState('')
  const [showContactModal, setShowContactModal] = useState(false)
  const [isSavingContact, setIsSavingContact] = useState(false)
  const [editingContact, setEditingContact] = useState<Partial<ClientContact> | null>(null)
  const [contactToDelete, setContactToDelete] = useState<ClientContact | null>(null)

  const [proposals, setProposals] = useState<Proposal[]>([])
  const [showProposalModal, setShowProposalModal] = useState(false)
  const [isSavingProposal, setIsSavingProposal] = useState(false)
  const [editingProposal, setEditingProposal] = useState<Partial<Proposal> | null>(null)
  const [proposalTotalValueInput, setProposalTotalValueInput] = useState('')
  const [proposalItems, setProposalItems] = useState<ProposalBuilderItem[]>([])
  const [originalProposalItemIds, setOriginalProposalItemIds] = useState<number[]>([])
  const [proposalToDelete, setProposalToDelete] = useState<Proposal | null>(null)
  const [contracts, setContracts] = useState<ClientContract[]>([])
  const [showContractModal, setShowContractModal] = useState(false)
  const [isSavingContract, setIsSavingContract] = useState(false)
  const [editingContract, setEditingContract] = useState<Partial<ClientContract> | null>(null)
  const [contractMonthlyValueInput, setContractMonthlyValueInput] = useState('')
  const [contractItems, setContractItems] = useState<ProposalBuilderItem[]>([])

  const tabs: Array<TabsItem<'visao' | 'dados' | 'contatos' | 'ocorrencias' | 'propostas'>> = [
    { key: 'visao', label: 'Visão Comercial', icon: EyeIcon },
    { key: 'dados', label: 'Cadastro', icon: BuildingOfficeIcon },
    { key: 'contatos', label: 'Contatos', icon: UserGroupIcon },
    { key: 'ocorrencias', label: 'Ocorrências', icon: ChatBubbleLeftRightIcon },
    { key: 'propostas', label: 'Propostas', icon: DocumentTextIcon },
  ]

  const proposalSummaryCards = useMemo(() => {
    const activeProposal = proposals.find((proposal) => proposal.status === 'em_analise')
    const closedProposal = proposals.find((proposal) => proposal.status === 'fechada')
    const totalValue = proposals.reduce((sum, proposal) => sum + Number(proposal.total_value || 0), 0)

    return [
      {
        label: 'Total de propostas',
        value: String(proposals.length),
        helper: proposals.length > 0 ? 'Histórico comercial já iniciado.' : 'Nenhuma proposta cadastrada.',
      },
      {
        label: 'Em negociação',
        value: activeProposal ? activeProposal.title : 'Nenhuma',
        helper: activeProposal ? formatProposalGridDate(activeProposal) : 'A oportunidade ainda não entrou em negociação formal.',
      },
      {
        label: 'Último fechamento',
        value: closedProposal ? closedProposal.title : 'Sem fechamento',
        helper: closedProposal?.closed_at ? new Date(closedProposal.closed_at).toLocaleDateString('pt-BR') : 'Nenhuma proposta fechada.',
      },
      {
        label: 'Valor acumulado',
        value: formatCurrency(totalValue),
        helper: 'Soma dos valores registrados nas propostas.',
      },
    ]
  }, [proposals])

  const contractSummaryCards = useMemo(() => {
    const activeContracts = contracts.filter((contract) => (contract.status || '').toLowerCase() === 'active')
    const totalMonthlyValue = contracts.reduce((sum, contract) => sum + Number(contract.monthly_value || 0), 0)
    const latestContract = contracts[0]

    return [
      {
        label: 'Contratos ativos',
        value: String(activeContracts.length),
        helper: activeContracts.length > 0 ? 'Há contrato sustentando a operação.' : 'Nenhum contrato ativo no momento.',
      },
      {
        label: 'Último contrato',
        value: latestContract?.code_or_identifier || 'Não gerado',
        helper: latestContract ? formatContractStatusLabel(latestContract.status) : 'Sem contrato registrado.',
      },
      {
        label: 'Início mais recente',
        value: latestContract?.start_date ? new Date(latestContract.start_date).toLocaleDateString('pt-BR') : '—',
        helper: latestContract ? 'Data de início do contrato mais recente.' : 'Nenhuma data de início disponível.',
      },
      {
        label: 'Valor mensal total',
        value: formatCurrency(totalMonthlyValue),
        helper: 'Soma dos valores mensais dos contratos listados.',
      },
    ]
  }, [contracts])

  const latestClosedProposal = useMemo(() => {
    return proposals
      .filter((proposal) => proposal.status === 'fechada')
      .sort((left, right) => {
        const leftDate = new Date(left.closed_at || left.updated_at || left.created_at || 0).getTime()
        const rightDate = new Date(right.closed_at || right.updated_at || right.created_at || 0).getTime()
        return rightDate - leftDate
      })[0] || null
  }, [proposals])

  const occurrenceSummaryCards = useMemo(() => {
    const openOccurrences = occurrences.filter((occurrence) => occurrence.status === 'open')
    const systemOccurrences = occurrences.filter((occurrence) => occurrence.source === 'system')
    const latestOccurrence = occurrences[0]

    return [
      {
        label: 'Ocorrências abertas',
        value: String(openOccurrences.length),
        helper: openOccurrences.length > 0 ? 'Existem pendências ou lembretes ativos.' : 'Nenhuma pendência aberta.',
      },
      {
        label: 'Geradas pelo sistema',
        value: String(systemOccurrences.length),
        helper: 'Eventos automáticos de cadastro, proposta e fechamento.',
      },
      {
        label: 'Última ocorrência',
        value: latestOccurrence?.title || 'Sem histórico',
        helper: latestOccurrence?.created_at ? new Date(latestOccurrence.created_at).toLocaleDateString('pt-BR') : 'Nenhuma ocorrência lançada.',
      },
      {
        label: 'Resolvidas',
        value: String(occurrences.filter((occurrence) => occurrence.status === 'resolved').length),
        helper: 'Ocorrências concluídas no histórico comercial.',
      },
    ]
  }, [occurrences])

  const occurrenceGridFilters: DataGridFilter<ClientOccurrence>[] = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { label: 'Todos os status', value: 'all' },
        { label: 'Aberta', value: 'open' },
        { label: 'Resolvida', value: 'resolved' },
      ],
      getValue: (occurrence) => occurrence.status,
    },
    {
      key: 'source',
      label: 'Origem',
      options: [
        { label: 'Todas as origens', value: 'all' },
        { label: 'Sistema', value: 'system' },
        { label: 'Manual', value: 'manual' },
      ],
      getValue: (occurrence) => occurrence.source,
    },
  ]

  const loadClient = async () => {
    const response = await clientService.get(id)
    const payload = response.data.data as Client
    setClient(payload)
    setEditForm({
      name: payload.name,
      registration_type: payload.registration_type || 'simple',
      cnpj: payload.cnpj || '',
      razao_social: payload.razao_social || '',
      nome_fantasia: payload.nome_fantasia || '',
      segment_id: payload.segment_id,
      zip_code: payload.zip_code || '',
      street: payload.street || '',
      number: payload.number || '',
      complement: payload.complement || '',
      district: payload.district || '',
      city: payload.city || '',
      state: payload.state || '',
      notes: payload.notes || '',
    })
  }

  const loadContacts = async () => {
    const data = await clientContactService.list(id)
    setContacts(data)
  }

  const loadOccurrences = async () => {
    try {
      const response = await clientOccurrenceService.listByClient(id)
      setOccurrences(response.data.data ?? [])
    } catch (error) {
      console.error('Error loading client occurrences', error)
      setOccurrences([])
    }
  }

  const loadProposals = async () => {
    const response = await proposalService.listByClient(id)
    setProposals(response.data.data ?? [])
  }

  const loadContracts = async () => {
    const contracts = await clientContractService.listByClient(id)
    setContracts(contracts)
  }

  const loadPageData = async () => {
    setLoading(true)
    try {
      const [segmentList, serviceList, companyDocumentList] = await Promise.all([
        clientSegmentService.list(),
        serviceCatalogService.list(),
        companyDocumentService.list(),
      ])
      setSegments(segmentList)
      setAvailableServices(serviceList)
      setCompanyDocuments(companyDocumentList.filter((document) => document.status === 'ativo'))
      await Promise.all([loadClient(), loadContacts(), loadOccurrences(), loadProposals(), loadContracts()])
    } catch (error) {
      router.push('/comercial/clientes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!Number.isFinite(id)) {
      router.push('/comercial/clientes')
      return
    }
    void loadPageData()
  }, [id, router])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    try {
      const rawCompanies = window.localStorage.getItem('gpros_companies')
      if (!rawCompanies) {
        setLinkedCompanies([])
        return
      }

      const parsed = JSON.parse(rawCompanies)
      if (!Array.isArray(parsed)) {
        setLinkedCompanies([])
        return
      }

      setLinkedCompanies(
        parsed
          .map((company) => ({
            company_id: Number(company.company_id ?? company.id ?? 0),
            name: String(company.name ?? ''),
          }))
          .filter((company) => Number.isFinite(company.company_id) && company.company_id > 0 && company.name),
      )
    } catch (error) {
      console.error('Error loading linked companies from storage', error)
      setLinkedCompanies([])
    }
  }, [])

  const handleUpdateClient = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSavingClient(true)
    try {
      await clientService.update(id, editForm)
      await loadClient()
      showToast('Cliente atualizado com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao atualizar cliente.'), 'error')
    } finally {
      setIsSavingClient(false)
    }
  }

  const openNewContactModal = () => {
    setEditingContact({
      name: '',
      role: '',
      email: '',
      phone: '',
      mobile: '',
      is_whatsapp: false,
      is_main: false,
      notes: '',
    })
    setShowContactModal(true)
  }

  const openNewOccurrenceModal = () => {
    setEditingOccurrence({
      type: '',
      title: '',
      description: '',
      status: 'open',
      source: 'manual',
      remind_at: '',
    })
    setOccurrenceReminderEnabled(false)
    setOccurrenceReminderDate('')
    setOccurrenceReminderTime('')
    setShowOccurrenceModal(true)
  }

  const openEditOccurrenceModal = (occurrence: ClientOccurrence) => {
    const reminder = splitDateTimeLocalInput(occurrence.remind_at)
    setEditingOccurrence({
      ...occurrence,
      remind_at: reminder.date && reminder.time ? `${reminder.date}T${reminder.time}` : '',
    })
    setOccurrenceReminderEnabled(Boolean(occurrence.remind_at))
    setOccurrenceReminderDate(reminder.date)
    setOccurrenceReminderTime(reminder.time)
    setShowOccurrenceModal(true)
  }

  const openEditContactModal = (contact: ClientContact) => {
    setEditingContact({ ...contact })
    setShowContactModal(true)
  }

  const handleSaveContact = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingContact?.name) return

    setIsSavingContact(true)
    try {
      const payload = {
        name: editingContact.name,
        role: editingContact.role || '',
        email: editingContact.email || null,
        phone: editingContact.phone || null,
        mobile: editingContact.mobile || null,
        is_whatsapp: Boolean(editingContact.is_whatsapp),
        is_main: Boolean(editingContact.is_main),
        notes: editingContact.notes || null,
      }

      if (editingContact.id) {
        await clientContactService.update(editingContact.id, payload)
      } else {
        await clientContactService.create(id, payload)
      }

      setShowContactModal(false)
      setEditingContact(null)
      await loadContacts()
      showToast('Contato salvo com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao salvar contato.'), 'error')
    } finally {
      setIsSavingContact(false)
    }
  }

  const handleDeleteContact = async () => {
    if (!contactToDelete) return
    try {
      await clientContactService.delete(contactToDelete.id)
      setContactToDelete(null)
      await loadContacts()
      showToast('Contato removido com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao remover contato.'), 'error')
    }
  }

  const handleSetMainContact = async (contactId: number) => {
    try {
      await clientContactService.setMain(contactId)
      await loadContacts()
      showToast('Contato principal atualizado.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao definir contato principal.'), 'error')
    }
  }

  const openNewProposalModal = () => {
    setEditingProposal({
      title: '',
      total_value: 0,
      observations: '',
      validity_date: '',
      closed_at: '',
      start_date: '',
      status: 'em_analise',
      type: 1,
    })
    setProposalTotalValueInput('')
    setProposalItems([])
    setOriginalProposalItemIds([])
    setShowProposalModal(true)
  }

  const openProposalModal = async (proposalId: number) => {
    try {
      const response = await proposalService.get(proposalId)
      const proposal = response.data.data as Proposal
      setEditingProposal({
        ...proposal,
        start_date: formatDateInput(proposal.start_date),
        end_date: formatDateInput(proposal.end_date),
        validity_date: formatDateInput(proposal.validity_date),
        closed_at: formatDateInput(proposal.closed_at),
      })
      setProposalTotalValueInput(numberToCurrencyMask(proposal.total_value))
      const items = (proposal.items || []).map((item) => {
        const resolvedService =
          availableServices.find((service) => service.id === item.service_id)
          || availableServices.find(
            (service) => normalizeLookupText(service.name) === normalizeLookupText(item.service?.name || item.service_name || ''),
          )

        return {
          tempKey: `item-${item.id}`,
          id: item.id,
          service_id: item.service_id ?? item.service?.id ?? resolvedService?.id ?? null,
          service_name: item.service?.name || item.service_name || resolvedService?.name || '',
          quantity: item.quantity || 1,
          unit_value: numberToCurrencyMask(item.unit_value),
          total_value: numberToCurrencyMask(item.total_value),
          notes: item.notes || '',
          manual_total_override:
            Boolean(item.total_value)
            && Boolean(item.unit_value)
            && Math.abs((item.total_value || 0) - ((item.quantity || 0) * (item.unit_value || 0))) > 0.009,
        }
      }) as ProposalBuilderItem[]
      setProposalItems(items)
      setOriginalProposalItemIds(items.map((item) => item.id).filter(Boolean) as number[])
      setShowProposalModal(true)
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao carregar proposta.'), 'error')
    }
  }

  const buildProposalItemPayload = (item: ProposalBuilderItem) => ({
    service_id: item.service_id,
    quantity: item.quantity,
    unit_value: item.unit_value ? parseCurrencyMask(item.unit_value) : null,
    total_value: item.total_value ? parseCurrencyMask(item.total_value) : null,
    notes: item.notes.trim() || null,
  })

  const handleSaveProposal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!editingProposal?.validity_date) {
      showToast('Informe a validade da proposta.', 'error')
      return
    }

    if (editingProposal.status === 'fechada' && !editingProposal.closed_at) {
      showToast('Informe a data de fechamento da proposta.', 'error')
      return
    }

    if (editingProposal.status === 'fechada' && !editingProposal.start_date) {
      showToast('Informe a data de inicio do contrato.', 'error')
      return
    }

    const invalidItem = proposalItems.find((item) => !item.service_id || item.quantity < 1)
    if (invalidItem) {
      showToast('Preencha serviço e quantidade em todos os itens adicionados.', 'error')
      return
    }

    setIsSavingProposal(true)
    try {
      const proposalPayload = {
        type: 1,
        title: (editingProposal.title || '').trim() || null,
        total_value: parseCurrencyMask(proposalTotalValueInput),
        observations: editingProposal.observations || null,
        validity_date: editingProposal.validity_date || null,
        start_date: editingProposal.status === 'fechada' ? editingProposal.start_date || null : null,
        status: editingProposal.status === 'fechada' ? 'em_analise' : (editingProposal.status || 'em_analise'),
        closed_at: null,
      }

      let proposalId = editingProposal.id

      if (proposalId) {
        await proposalService.update(proposalId, proposalPayload)
      } else {
        const response = await proposalService.create(id, proposalPayload)
        proposalId = response.data.data.id
      }

      const activeItemIds = proposalItems.map((item) => item.id).filter(Boolean) as number[]
      const removedItemIds = originalProposalItemIds.filter((itemId) => !activeItemIds.includes(itemId))

      for (const itemId of removedItemIds) {
        await proposalService.deleteItem(itemId)
      }

      for (const item of proposalItems) {
        const payload = buildProposalItemPayload(item)
        if (item.id) {
          await proposalService.updateItem(item.id, payload)
        } else if (proposalId) {
          await proposalService.addItem(proposalId, payload)
        }
      }

      if (proposalId && editingProposal.status === 'fechada') {
        await proposalService.update(proposalId, {
          ...proposalPayload,
          start_date: editingProposal.start_date || null,
          status: 'fechada',
          closed_at: editingProposal.closed_at || null,
        })
      }

      setShowProposalModal(false)
      setEditingProposal(null)
      setProposalItems([])
      setOriginalProposalItemIds([])
      await Promise.all([loadProposals(), loadContracts(), loadClient(), loadOccurrences()])
      showToast('Proposta salva com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao salvar proposta.'), 'error')
    } finally {
      setIsSavingProposal(false)
    }
  }

  const handleDeleteProposal = async () => {
    if (!proposalToDelete) return
    try {
      await proposalService.delete(proposalToDelete.id)
      setProposalToDelete(null)
      await loadProposals()
      showToast('Proposta removida com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao remover proposta.'), 'error')
    }
  }

  const openNewContractModal = () => {
    setEditingContract({
      source_proposal_id: null,
      linked_company_id: null,
      contract_category: 'fixed_contract',
      status: 'active',
      start_date: '',
      end_date: '',
      monthly_value: 0,
    })
    setContractMonthlyValueInput('')
    setContractItems([])
    setShowContractModal(true)
  }

  const openEditContractModal = (contract: ClientContract) => {
    setEditingContract({
      ...contract,
      source_proposal_id: contract.source_proposal_id ?? null,
      linked_company_id: contract.linked_company_id ?? null,
      contract_category: contract.contract_category || 'fixed_contract',
      start_date: formatDateInput(contract.start_date),
      end_date: formatDateInput(contract.end_date),
    })
    setContractMonthlyValueInput(numberToCurrencyMask(contract.monthly_value))
    setContractItems(
      (contract.services || []).map((item) => ({
        tempKey: `contract-item-${item.id}`,
        id: item.id,
        service_id: item.service_id ?? item.service?.id ?? null,
        service_name: item.service_name || item.service?.name || item.role?.name || '',
        quantity: item.quantity || 1,
        unit_value: numberToCurrencyMask(item.unit_value),
        total_value: numberToCurrencyMask(item.total_value),
        notes: item.notes || '',
      })),
    )
    setShowContractModal(true)
  }

  const handleSaveContract = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!editingContract?.start_date) {
      showToast('Informe a data de inicio do contrato.', 'error')
      return
    }

    const invalidItem = contractItems.find((item) => !item.service_id || item.quantity < 1)
    if (invalidItem) {
      showToast('Inclua servicos validos no contrato.', 'error')
      return
    }

    setIsSavingContract(true)
    try {
      const payload: ClientContractPayload = {
        source_proposal_id: editingContract.source_proposal_id ? Number(editingContract.source_proposal_id) : null,
        linked_company_id: editingContract.linked_company_id ? Number(editingContract.linked_company_id) : null,
        contract_category: (editingContract.contract_category as ContractCategory) || 'fixed_contract',
        status: (editingContract.status as ContractStatus) || 'active',
        start_date: String(editingContract.start_date),
        end_date: editingContract.end_date ? String(editingContract.end_date) : null,
        monthly_value: parseCurrencyMask(contractMonthlyValueInput),
        items: contractItems.map((item) => ({
          service_id: Number(item.service_id),
          quantity: Number(item.quantity || 0),
          unit_value: item.unit_value ? parseCurrencyMask(item.unit_value) : 0,
          total_value: item.total_value ? parseCurrencyMask(item.total_value) : 0,
          notes: item.notes.trim() || null,
        })),
      }

      if (editingContract.id) {
        await clientContractService.update(editingContract.id, payload)
      } else {
        await clientContractService.create(id, payload)
      }

      setShowContractModal(false)
      setEditingContract(null)
      setContractMonthlyValueInput('')
      setContractItems([])
      await Promise.all([loadContracts(), loadClient()])
      showToast('Contrato salvo com sucesso.', 'success')
    } catch (error: any) {
      showToast(getErrorMessage(error, 'Erro ao salvar contrato.'), 'error')
    } finally {
      setIsSavingContract(false)
    }
  }

  // ---- Work-site expand/collapse + relations ----
  const occurrenceGridColumns: DataGridColumn<ClientOccurrence>[] = [
    {
      key: 'status',
      header: 'Status',
      width: '11%',
      sortable: true,
      accessor: (occurrence) => occurrence.status || '',
      render: (occurrence) => (
        <span className={occurrence.status === 'resolved' ? 'badge badge-active' : 'badge badge-warning'}>
          {occurrence.status === 'resolved' ? 'Resolvida' : 'Aberta'}
        </span>
      ),
    },
    {
      key: 'source',
      header: 'Origem',
      width: '10%',
      sortable: true,
      accessor: (occurrence) => occurrence.source || '',
      render: (occurrence) => (
        <span className={occurrence.source === 'system' ? 'badge badge-info' : 'badge badge-inactive'}>
          {occurrence.source === 'system' ? 'Sistema' : 'Manual'}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      width: '12%',
      sortable: true,
      accessor: (occurrence) => resolveOccurrenceTitle(occurrence.type),
      render: (occurrence) => <span className="badge badge-manager">{resolveOccurrenceTitle(occurrence.type)}</span>,
    },
    {
      key: 'title',
      header: 'Ocorrência',
      width: '24%',
      sortable: true,
      accessor: (occurrence) => occurrence.title || '',
      render: (occurrence) => (
        <div style={{ display: 'grid', gap: '6px' }}>
          <strong style={dataTablePrimaryTextStyle}>{occurrence.title}</strong>
          <span style={dataTableMutedTextStyle}>Criada em {formatOccurrenceCreatedAt(occurrence.created_at)}</span>
        </div>
      ),
    },
    {
      key: 'remind_at',
      header: 'Retorno',
      width: '16%',
      sortable: true,
      accessor: (occurrence) => occurrence.remind_at ? new Date(occurrence.remind_at) : '',
      render: (occurrence) => (
        <span style={occurrence.remind_at ? dataTablePrimaryTextStyle : dataTableMutedTextStyle}>
          {occurrence.remind_at ? formatOccurrenceReminderLabel(occurrence.remind_at) : '—'}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Descrição',
      width: '19%',
      render: (occurrence) => <span style={dataTableMutedTextStyle}>{occurrence.description || '—'}</span>,
    },
    {
      key: 'actions',
      header: 'Ações',
      width: '8%',
      align: 'right',
      render: (occurrence) => (
        <div className="table-actions" style={{ justifyContent: 'flex-end', gap: '8px' }}>
          {occurrence.source !== 'system' ? (
            <button
              type="button"
              className="btn-icon-only"
              title="Editar ocorrência"
              onClick={() => openEditOccurrenceModal(occurrence)}
            >
              <PencilSquareIcon style={{ width: 16, height: 16 }} />
            </button>
          ) : null}
          {occurrence.status !== 'resolved' ? (
            <button
              type="button"
              className="btn-icon-only"
              title="Resolver ocorrência"
              onClick={() => void handleResolveOccurrence(occurrence)}
            >
              <CheckCircleIcon style={{ width: 16, height: 16 }} />
            </button>
          ) : null}
        </div>
      ),
    },
  ]

  const contactGridFilters: DataGridFilter<ClientContact>[] = [
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      options: [
        { label: 'Todos', value: 'all' },
        { label: 'Com WhatsApp', value: 'true' },
        { label: 'Sem WhatsApp', value: 'false' },
      ],
      getValue: (contact) => String(Boolean(contact.is_whatsapp)),
    },
    {
      key: 'principal',
      label: 'Principal',
      options: [
        { label: 'Todos', value: 'all' },
        { label: 'Principal', value: 'true' },
        { label: 'Demais', value: 'false' },
      ],
      getValue: (contact) => String(Boolean(contact.is_main)),
    },
  ]

  const contactGridColumns: DataGridColumn<ClientContact>[] = [
    {
      key: 'name',
      header: 'Nome',
      width: '17%',
      sortable: true,
      accessor: (contact) => contact.name || '',
      render: (contact) => <strong style={dataTablePrimaryTextStyle}>{contact.name}</strong>,
    },
    {
      key: 'role',
      header: 'Cargo',
      width: '12%',
      sortable: true,
      accessor: (contact) => contact.role || '',
      render: (contact) => <span style={dataTableMutedTextStyle}>{contact.role || '—'}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      width: '23%',
      sortable: true,
      accessor: (contact) => contact.email || '',
      render: (contact) => <span style={{ ...dataTableMutedTextStyle, wordBreak: 'break-word' }}>{contact.email || '—'}</span>,
    },
    {
      key: 'phone',
      header: 'Telefone',
      width: '13%',
      accessor: (contact) => contact.phone || '',
      render: (contact) => <span style={dataTableMutedTextStyle}>{contact.phone || '—'}</span>,
    },
    {
      key: 'mobile',
      header: 'Celular',
      width: '13%',
      accessor: (contact) => contact.mobile || '',
      render: (contact) => <span style={dataTableMutedTextStyle}>{contact.mobile || '—'}</span>,
    },
    {
      key: 'whatsapp',
      header: 'WhatsApp',
      width: '9%',
      align: 'center',
      sortable: true,
      accessor: (contact) => String(Boolean(contact.is_whatsapp)),
      render: (contact) =>
        contact.is_whatsapp ? (
          <ChatBubbleLeftRightIcon style={{ width: 18, height: 18, color: '#16a34a' }} />
        ) : (
          <span style={dataTableMutedTextStyle}>—</span>
        ),
    },
    {
      key: 'principal',
      header: 'Principal',
      width: '10%',
      align: 'center',
      sortable: true,
      accessor: (contact) => String(Boolean(contact.is_main)),
      render: (contact) =>
        contact.is_main ? <span className="badge badge-active">Principal</span> : <span style={dataTableMutedTextStyle}>—</span>,
    },
    {
      key: 'actions',
      header: 'Ações',
      width: '8%',
      align: 'right',
      render: (contact) => (
        <div className="table-actions" style={{ justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            className="btn-icon-only"
            title="Editar contato"
            onClick={() => openEditContactModal(contact)}
          >
            <PencilSquareIcon style={{ width: 16, height: 16 }} />
          </button>
          <button
            type="button"
            className="btn-icon-only"
            title={contact.is_main ? 'Contato principal' : 'Definir principal'}
            onClick={() => void handleSetMainContact(contact.id)}
            disabled={contact.is_main}
          >
            <CheckCircleIcon style={{ width: 16, height: 16 }} />
          </button>
          <button
            type="button"
            className="btn-icon-only danger"
            title="Excluir contato"
            onClick={() => setContactToDelete(contact)}
          >
            <TrashIcon style={{ width: 16, height: 16 }} />
          </button>
        </div>
      ),
    },
  ]

  const proposalGridFilters: DataGridFilter<Proposal>[] = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { label: 'Todos', value: 'all' },
        { label: 'Em negociação', value: 'em_analise' },
        { label: 'Fechada', value: 'fechada' },
        { label: 'Cancelada', value: 'cancelada' },
        { label: 'Sem interesse', value: 'sem_interesse' },
      ],
      getValue: (proposal) => proposal.status,
    },
  ]

  const proposalGridColumns: DataGridColumn<Proposal>[] = [
    {
      key: 'status',
      header: 'Status',
      width: '14%',
      sortable: true,
      accessor: (proposal) => proposal.status || '',
      render: (proposal) => <StatusBadge status={proposal.status} />,
    },
    {
      key: 'title',
      header: 'Proposta',
      width: '24%',
      sortable: true,
      accessor: (proposal) => proposal.title || '',
      render: (proposal) => (
        <div style={{ display: 'grid', gap: '6px' }}>
          <strong style={dataTablePrimaryTextStyle}>{proposal.title}</strong>
          {proposal.observations ? <span style={dataTableMutedTextStyle}>{proposal.observations}</span> : null}
        </div>
      ),
    },
    {
      key: 'validity_date',
      header: 'Validade',
      width: '18%',
      sortable: true,
      accessor: (proposal) => proposal.validity_date ? new Date(proposal.validity_date) : '',
      render: (proposal) => <span style={dataTableMutedTextStyle}>{formatProposalGridDate(proposal)}</span>,
    },
    {
      key: 'total_value',
      header: 'Valor',
      width: '14%',
      sortable: true,
      accessor: (proposal) => Number(proposal.total_value || 0),
      render: (proposal) => <strong style={dataTablePrimaryTextStyle}>{formatCurrency(proposal.total_value)}</strong>,
    },
    {
      key: 'closed_at',
      header: 'Fechamento',
      width: '12%',
      sortable: true,
      accessor: (proposal) => proposal.closed_at ? new Date(proposal.closed_at) : '',
      render: (proposal) => <span style={dataTableMutedTextStyle}>{proposal.closed_at ? new Date(proposal.closed_at).toLocaleDateString('pt-BR') : '—'}</span>,
    },
    {
      key: 'actions',
      header: 'Ações',
      width: '8%',
      align: 'right',
      render: (proposal) => (
        <div className="table-actions" style={{ justifyContent: 'flex-end', gap: '8px' }}>
          <IconActionButton tooltip="Abrir proposta" onClick={() => void openProposalModal(proposal.id)}>
            <PencilSquareIcon className="bi" />
          </IconActionButton>
          <IconActionButton tooltip="Excluir proposta" className="danger" onClick={() => setProposalToDelete(proposal)}>
            <TrashIcon className="bi" />
          </IconActionButton>
        </div>
      ),
    },
  ]

  if (loading) {
    return (
      <div className={`${styles.page} ${styles.loadingPage}`}>
        <Card className={styles.surfaceCard}>
          <div style={{ minHeight: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Loading message="Carregando dados do cliente..." />
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.topSection}>
        <PageHeader
          title={client?.name || 'Cliente'}
          subtitle="Acompanhe cadastro, relacionamento comercial, propostas e contratos em um só lugar."
          breadcrumb={['Comercial', 'Clientes']}
          actions={(
            <Button
              variant="secondary"
              onClick={() => router.push('/comercial/clientes')}
              aria-label="Voltar para clientes"
              title="Voltar para clientes"
            >
              <ArrowLeftIcon style={{ width: 18, height: 18 }} />
              Voltar
            </Button>
          )}
        />

        <div className={styles.metaSurface}>
          <div className={styles.metaRow}>
            <div className={styles.badgeRow}>
              <Badge variant={getCommercialBadgeVariant(client?.registration_type)}>
                {client?.registration_type === 'group' ? 'Grupo comercial' : 'Cliente comercial'}
              </Badge>
              {client?.segment?.name ? <Badge variant="info">{client.segment.name}</Badge> : null}
              {client?.group?.name ? <Badge variant="default">Grupo: {client.group.name}</Badge> : null}
            </div>

            <div className={styles.statusGroup}>
              <span className={styles.statusLabel}>Status</span>
              <Badge variant={getClientStatusBadgeVariant(client?.status)}>
                {formatClientStatusLabel(client?.status)}
              </Badge>
            </div>
          </div>

          <div className={styles.tabsWrap}>
            <Tabs
              items={tabs}
              activeKey={activeTab as 'visao' | 'dados' | 'contatos' | 'ocorrencias' | 'propostas'}
              onChange={(key) => setActiveTab(key)}
              tabClassName={styles.tabButton}
              ariaLabel="Navegação do detalhe do cliente"
            />
          </div>
        </div>
      </div>

      {activeTab === 'visao' ? (
        <div className={styles.sectionStack}>
          <Card className={styles.surfaceCard}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader title="Resumo comercial" className={styles.sectionHeaderFill} />
              <div className={styles.sectionActions}>
                <Button variant="secondary" onClick={() => setActiveTab('dados')}>
                  Revisar cadastro
                </Button>
                <Button onClick={openNewProposalModal}>
                  <PlusIcon style={{ width: 16, height: 16 }} />
                  Nova Proposta
                </Button>
              </div>
            </div>

            <div className={styles.summaryGrid}>
              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Próxima ação sugerida</span>
                <strong className={styles.summaryValue}>
                  {proposals.length === 0
                    ? 'Cadastrar a primeira proposta'
                    : client?.status === 'prospeccao'
                      ? 'Qualificar oportunidade'
                      : 'Atualizar andamento comercial'}
                </strong>
                <p className={styles.summaryHelper}>
                  {proposals.length === 0
                    ? 'O pipeline passa a refletir melhor a oportunidade depois da primeira proposta.'
                    : 'Use as abas de propostas e contratos para acompanhar o relacionamento comercial.'}
                </p>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Contatos</span>
                <strong className={styles.summaryValue}>{contacts.length}</strong>
                <p className={styles.summaryHelper}>
                  {contacts.length > 0 ? 'Há contatos registrados para o relacionamento comercial.' : 'Ainda não existem contatos vinculados.'}
                </p>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Propostas</span>
                <strong className={styles.summaryValue}>{proposals.length}</strong>
                <p className={styles.summaryHelper}>
                  {proposals.length > 0 ? 'Existem propostas registradas para esta conta.' : 'Nenhuma proposta criada até o momento.'}
                </p>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Contratos</span>
                <strong className={styles.summaryValue}>{contracts.length}</strong>
                <p className={styles.summaryHelper}>
                  {contracts.length > 0 ? 'Já há contrato associado ao cliente.' : 'Nenhum contrato gerado até agora.'}
                </p>
              </article>
            </div>
          </Card>

          <div className={styles.dualGrid}>
            <Card className={styles.surfaceCard}>
              <div className={styles.sectionHeaderRow}>
                <SectionHeader title="Situação atual" className={styles.sectionHeaderFill} />
              </div>

              <div className={styles.detailsGrid}>
                {[
                  ['Segmento', client?.segment?.name || 'Não definido'],
                  ['Tipo', client?.registration_type === 'group' ? 'Grupo de clientes' : 'Cliente simples'],
                  ['Cidade base', [client?.city, client?.state].filter(Boolean).join('/') || 'Não preenchida'],
                ].map(([label, value]) => (
                  <div key={label} className={styles.detailRow}>
                    <span className={styles.detailLabel}>{label}</span>
                    <strong className={styles.detailValue}>{value}</strong>
                  </div>
                ))}
              </div>
            </Card>

            <Card className={styles.surfaceCard}>
              <div className={styles.sectionHeaderRow}>
                <SectionHeader title="Observações comerciais" className={styles.sectionHeaderFill} />
              </div>
              <p className={styles.notesText}>
                {client?.notes?.trim()
                  ? client.notes
                  : 'Nenhuma observação comercial registrada. Use o cadastro para complementar contexto e particularidades da negociação.'}
              </p>
            </Card>
          </div>
        </div>
      ) : null}

      {activeTab === 'dados' ? (
        <form onSubmit={handleUpdateClient} className="form-card client-detail-form-card">
          <div className={styles.formBody}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader title="Cadastro completo" className={styles.sectionHeaderFill} />
            </div>
            <div className="form-grid">
              <div className="form-group full-width">
                <h4 className={styles.subsectionTitle}>Identificação</h4>
              </div>

              <div className="form-group full-width">
                <label className="form-label">Nome <span className="req">*</span></label>
                <input
                  required
                  type="text"
                  className="form-input"
                  value={editForm.name || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))}
                />
              </div>

              <div className="form-group full-width">
                <label className="form-label">Tipo de cadastro</label>
                <select
                  className="form-select"
                  value={String(editForm.registration_type || 'simple')}
                  onChange={(event) => setEditForm((current) => ({ ...current, registration_type: event.target.value as 'simple' | 'group' }))}
                >
                  <option value="simple">Cliente simples</option>
                  <option value="group">Grupo de clientes</option>
                </select>
              </div>

              <div className="form-group">
                <CnpjLookupField
                  value={editForm.cnpj || ''}
                  onChange={(value) => setEditForm((current) => ({ ...current, cnpj: value }))}
                  onLookup={(data) =>
                    setEditForm((current) => ({
                      ...current,
                      razao_social: data.razao_social,
                      nome_fantasia: data.nome_fantasia,
                    }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Razão Social</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.razao_social || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, razao_social: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Nome Fantasia</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.nome_fantasia || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, nome_fantasia: event.target.value }))}
                />
              </div>

              <div className="form-group full-width">
                <label className="form-label">Segmento</label>
                <select
                  className="form-select"
                  value={editForm.segment_id || ''}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      segment_id: event.target.value ? Number(event.target.value) : undefined,
                    }))
                  }
                >
                  <option value="">Selecione um segmento</option>
                  {segments.map((segment) => (
                    <option key={segment.id} value={segment.id}>
                      {segment.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group full-width">
                <h4 className={styles.subsectionTitle}>Endereço</h4>
              </div>

              <div className="form-group full-width">
                <CepLookupField
                  value={editForm.zip_code || ''}
                  onChange={(value) => setEditForm((current) => ({ ...current, zip_code: value }))}
                  onLookup={(data) =>
                    data
                      ? setEditForm((current) => ({
                          ...current,
                          zip_code: data.cep || current.zip_code,
                          street: data.logradouro || '',
                          complement: data.complemento || '',
                          district: data.bairro || '',
                          city: data.localidade || '',
                          state: data.uf || '',
                        }))
                      : null
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Rua</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.street || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, street: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Número</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.number || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, number: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Complemento</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.complement || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, complement: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bairro</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.district || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, district: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Cidade</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.city || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, city: event.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">UF</label>
                <select
                  className="form-select"
                  value={editForm.state || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, state: event.target.value }))}
                >
                  <option value="">Selecione a UF</option>
                  {UF_OPTIONS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group full-width">
                <h4 className={styles.subsectionTitle}>Observações</h4>
              </div>

              <div className="form-group full-width">
                <textarea
                  rows={4}
                  className="form-textarea"
                  value={editForm.notes || ''}
                  onChange={(event) => setEditForm((current) => ({ ...current, notes: event.target.value }))}
                />
              </div>
            </div>
          </div>

          <AuditFooter
            createdByName={client?.created_by_name}
            createdAt={client?.created_at}
            updatedByName={client?.updated_by_name}
            updatedAt={client?.updated_at}
            actions={
              <Button type="submit" disabled={isSavingClient}>
                {isSavingClient ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            }
          />
        </form>
      ) : null}

      {activeTab === 'ocorrencias' ? (
        <div className={styles.contentGrid}>
          <Card className={styles.surfaceCard}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader title="Ocorrências comerciais" className={styles.sectionHeaderFill} />
              <div className={styles.sectionActions}>
                <Button type="button" onClick={openNewOccurrenceModal}>
                  <PlusIcon style={{ width: 16, height: 16 }} />
                  Nova Ocorrência
                </Button>
              </div>
            </div>

            <div className={styles.summaryGrid}>
              {occurrenceSummaryCards.map((card) => (
                <article key={card.label} className={styles.summaryCard}>
                  <span className={styles.summaryLabel}>{card.label}</span>
                  <strong className={styles.summaryValue}>{card.value}</strong>
                  <p className={styles.summaryHelper}>{card.helper}</p>
                </article>
              ))}
            </div>
          </Card>

          {occurrences.length === 0 ? (
            <Card className={`${styles.surfaceCardCompact} ${styles.emptyState}`}>
              Nenhuma ocorrência comercial registrada.
            </Card>
          ) : (
            <Card className={styles.surfaceCardCompact}>
              <div className={styles.gridCardBody}>
                <DataGrid
                  data={occurrences}
                  columns={occurrenceGridColumns}
                  rowKey={(occurrence) => String(occurrence.id)}
                  searchable
                  searchPlaceholder="Buscar por título, descrição ou tipo..."
                  searchBy={[
                    (occurrence) => occurrence.title,
                    (occurrence) => occurrence.description,
                    (occurrence) => resolveOccurrenceTitle(occurrence.type),
                  ]}
                  filters={occurrenceGridFilters}
                  initialPageSize={10}
                  pageSizeOptions={[10, 25, 50, 100]}
                  emptyMessage="Nenhuma ocorrência encontrada para os filtros aplicados."
                  maxBodyHeight="720px"
                />
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {activeTab === 'contatos' ? (
        <div className={styles.contentGrid}>
          <Card className={styles.surfaceCard}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader title="Contatos" className={styles.sectionHeaderFill} />
              <div className={styles.sectionActions}>
                <Button type="button" onClick={openNewContactModal}>
                  <PlusIcon style={{ width: 16, height: 16 }} />
                  Novo Contato
                </Button>
              </div>
            </div>

            <div className={styles.summaryGrid}>
              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Contatos cadastrados</span>
                <strong className={styles.summaryValue}>{String(contacts.length)}</strong>
                <p className={styles.summaryHelper}>
                  {contacts.length > 0 ? 'Relacionamentos comerciais registrados para este cliente.' : 'Nenhum contato cadastrado até o momento.'}
                </p>
              </article>
              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Com WhatsApp</span>
                <strong className={styles.summaryValue}>{String(contacts.filter((contact) => contact.is_whatsapp).length)}</strong>
                <p className={styles.summaryHelper}>Contatos habilitados para comunicação rápida.</p>
              </article>
              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Principal</span>
                <strong className={styles.summaryValue}>{contacts.find((contact) => contact.is_main)?.name || 'Não definido'}</strong>
                <p className={styles.summaryHelper}>Contato de referência para este cliente.</p>
              </article>
            </div>
          </Card>

          <Card className={styles.surfaceCardCompact}>
            <div className={styles.gridCardBody}>
              <DataGrid
                data={contacts}
                columns={contactGridColumns}
                rowKey={(contact) => String(contact.id)}
                searchable
                searchPlaceholder="Buscar por nome, cargo, email ou telefone..."
                searchBy={[
                  (contact) => contact.name,
                  (contact) => contact.role,
                  (contact) => contact.email,
                  (contact) => contact.phone,
                  (contact) => contact.mobile,
                ]}
                filters={contactGridFilters}
                initialPageSize={10}
                pageSizeOptions={[10, 25, 50, 100]}
                emptyMessage="Nenhum contato encontrado para os filtros aplicados."
                maxBodyHeight="720px"
              />
            </div>
          </Card>
        </div>
      ) : null}

      {activeTab === 'propostas' ? (
        <div className={styles.contentGrid}>
          <Card className={styles.surfaceCard}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader title="Propostas" className={styles.sectionHeaderFill} />
              <div className={styles.sectionActions}>
                <Button type="button" onClick={openNewProposalModal}>
                  <PlusIcon style={{ width: 16, height: 16 }} />
                  Nova Proposta
                </Button>
              </div>
            </div>

            <div className={styles.summaryGrid}>
              {proposalSummaryCards.map((card) => (
                <article key={card.label} className={styles.summaryCard}>
                  <span className={styles.summaryLabel}>{card.label}</span>
                  <strong className={styles.summaryValue}>{card.value}</strong>
                  <p className={styles.summaryHelper}>{card.helper}</p>
                </article>
              ))}
            </div>
          </Card>

          {proposals.length === 0 ? (
            <Card className={`${styles.surfaceCardCompact} ${styles.emptyState}`}>
              Nenhuma proposta registrada.
            </Card>
          ) : (
            <Card className={styles.surfaceCardCompact}>
              <div className={styles.gridCardBody}>
                <DataGrid
                  data={proposals}
                  columns={proposalGridColumns}
                  rowKey={(proposal) => String(proposal.id)}
                  searchable
                  searchPlaceholder="Buscar por título, observação ou status..."
                  searchBy={[
                    (proposal) => proposal.title,
                    (proposal) => proposal.observations,
                    (proposal) => proposal.status_label || proposal.status,
                  ]}
                  filters={proposalGridFilters}
                  initialPageSize={10}
                  pageSizeOptions={[10, 25, 50, 100]}
                  emptyMessage="Nenhuma proposta encontrada para os filtros aplicados."
                  maxBodyHeight="720px"
                />
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {activeTab === 'contratos' ? (
        <div className={styles.contentGrid}>
          <Card className={styles.surfaceCard}>
            <div className={styles.sectionHeaderRow}>
              <SectionHeader
                title="Contratos"
                subtitle="Acompanhe a sustentação da operação a partir dos contratos vinculados às propostas fechadas."
                className={styles.sectionHeaderFill}
              />
              <div className={styles.sectionActions}>
                <Button type="button" onClick={openNewContractModal}>
                  <PlusIcon style={{ width: 16, height: 16 }} />
                  Incluir Contrato
                </Button>
              </div>
            </div>

            <div className={styles.summaryGrid}>
              {contractSummaryCards.map((card) => (
                <article key={card.label} className={styles.summaryCard}>
                  <span className={styles.summaryLabel}>{card.label}</span>
                  <strong className={styles.summaryValue}>{card.value}</strong>
                  <p className={styles.summaryHelper}>{card.helper}</p>
                </article>
              ))}
            </div>
          </Card>

          {contracts.length === 0 ? (
            <Card className={`${styles.surfaceCardCompact} ${styles.emptyState}`}>
              Nenhum contrato gerado para este cliente.
            </Card>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {contracts.map((contract) => (
                <Card key={contract.id} className={styles.surfaceCardCompact}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '16px' }}>
                    <div style={{ display: 'grid', gap: '10px', minWidth: 0 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        <Badge variant={resolveContractBadgeVariant(contract.status)}>
                          {formatContractStatusLabel(contract.status)}
                        </Badge>
                        <Badge variant="default">{contract.services?.length || 0} serviço(s)</Badge>
                        {contract.code_or_identifier ? (
                          <Badge variant="info">{contract.code_or_identifier}</Badge>
                        ) : null}
                      </div>
                      <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '18px' }}>
                        {formatLinkedProposalLabel(contract.source_proposal, contract.source_proposal?.closed_at || null)}
                      </h4>
                      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                        Início {contract.start_date ? new Date(contract.start_date).toLocaleDateString('pt-BR') : '—'} · Valor mensal {formatCurrency(contract.monthly_value || 0)}
                      </p>
                      {contract.linked_company?.name ? (
                        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                          Empresa vinculada: {contract.linked_company.name}
                        </p>
                      ) : null}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className={styles.iconAction}
                        title="Editar contrato"
                        onClick={() => openEditContractModal(contract)}
                      >
                        <PencilSquareIcon style={{ width: 16, height: 16 }} />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div className={`modal-backdrop client-detail-modal-backdrop ${showContactModal ? 'show' : ''}`}>
        <div className="modal">
          <div className="modal-header">
            <h3>{editingContact?.id ? 'Editar Contato' : 'Novo Contato'}</h3>
            <button type="button" onClick={() => setShowContactModal(false)} className="modal-close" aria-label="Fechar">
              <CloseIcon />
            </button>
          </div>

          <form onSubmit={handleSaveContact} className="modal-form-flex">
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">Nome <span className="req">*</span></label>
                  <input
                    required
                    type="text"
                    className="form-input"
                    value={editingContact?.name || ''}
                    onChange={(event) =>
                      setEditingContact((current) => (current ? { ...current, name: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Cargo</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editingContact?.role || ''}
                    onChange={(event) =>
                      setEditingContact((current) => (current ? { ...current, role: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={editingContact?.email || ''}
                    onChange={(event) =>
                      setEditingContact((current) => (current ? { ...current, email: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Telefone</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editingContact?.phone || ''}
                    onChange={(event) =>
                      setEditingContact((current) =>
                        current ? { ...current, phone: formatPhone(event.target.value) } : null,
                      )
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Celular</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editingContact?.mobile || ''}
                    onChange={(event) =>
                      setEditingContact((current) =>
                        current ? { ...current, mobile: formatPhone(event.target.value) } : null,
                      )
                    }
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-check">
                    <input
                      type="checkbox"
                      checked={Boolean(editingContact?.is_whatsapp)}
                      onChange={(event) =>
                        setEditingContact((current) =>
                          current ? { ...current, is_whatsapp: event.target.checked } : null,
                        )
                      }
                    />
                    <span className="form-check-label">É WhatsApp?</span>
                  </label>
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Observações</label>
                  <textarea
                    rows={3}
                    className="form-textarea"
                    value={editingContact?.notes || ''}
                    onChange={(event) =>
                      setEditingContact((current) => (current ? { ...current, notes: event.target.value } : null))
                    }
                  />
                </div>
              </div>

              {editingContact?.id ? (
                <div style={{ marginTop: '20px' }}>
                  <AuditFooter
                    createdByName={editingContact.created_by_name}
                    createdAt={editingContact.created_at}
                    updatedByName={editingContact.updated_by_name}
                    updatedAt={editingContact.updated_at}
                  />
                </div>
              ) : null}
            </div>

            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setShowContactModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingContact}>
                {isSavingContact ? 'Salvando...' : 'Salvar Contato'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      <div className={`modal-backdrop client-detail-modal-backdrop ${showOccurrenceModal ? 'show' : ''}`}>
        <div className="modal" style={{ maxWidth: '860px' }}>
          <div className="modal-header">
            <h3>{editingOccurrence?.id ? 'Editar Ocorrência' : 'Nova Ocorrência'}</h3>
            <button type="button" onClick={() => setShowOccurrenceModal(false)} className="modal-close" aria-label="Fechar">
              <CloseIcon />
            </button>
          </div>

          <form onSubmit={handleSaveOccurrence} className="modal-form-flex">
            <div className="modal-body">
              <div className="form-grid" style={{ gridTemplateColumns: occurrenceReminderEnabled ? 'minmax(0, 1.4fr) minmax(180px, 1fr) minmax(150px, 0.8fr)' : 'repeat(2, minmax(0, 1fr))' }}>
                <div className="form-group">
                  <label className="form-label">Tipo de Ocorrência <span className="req">*</span></label>
                  <select
                    required
                    className="form-select"
                    value={editingOccurrence?.type || ''}
                    onChange={(event) =>
                      setEditingOccurrence((current) => (current ? { ...current, type: event.target.value } : null))
                    }
                  >
                    <option value="">Selecione o tipo de ocorrência</option>
                    {OCCURRENCE_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group full-width" style={{ display: 'grid', gap: '12px', marginTop: '-4px' }}>
                  <label className="form-label" style={{ marginBottom: 0 }}>Agendar retorno</label>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '10px',
                      width: 'fit-content',
                      padding: '10px 14px',
                      borderRadius: '14px',
                      border: '1px solid var(--border)',
                      background: occurrenceReminderEnabled ? 'var(--accent-light)' : '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={occurrenceReminderEnabled}
                      onChange={(event) => {
                        const enabled = event.target.checked
                        setOccurrenceReminderEnabled(enabled)

                        if (!enabled) {
                          setOccurrenceReminderDate('')
                          setOccurrenceReminderTime('')
                        }
                      }}
                    />
                    <span style={{ color: 'var(--text-primary)', fontSize: '14px', fontWeight: 600 }}>
                      {occurrenceReminderEnabled ? 'Retorno ativado' : 'Ativar retorno'}
                    </span>
                  </label>
                </div>

                {occurrenceReminderEnabled ? (
                  <>
                    <div className="form-group">
                      <label className="form-label">Data do retorno</label>
                      <input
                        required
                        type="date"
                        className="form-input"
                        value={occurrenceReminderDate}
                        onChange={(event) => setOccurrenceReminderDate(event.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Hora do retorno</label>
                      <input
                        required
                        type="time"
                        className="form-input"
                        value={occurrenceReminderTime}
                        onChange={(event) => setOccurrenceReminderTime(event.target.value)}
                      />
                    </div>
                  </>
                ) : null}

                <div className="form-group full-width">
                  <label className="form-label">Descrição</label>
                  <textarea
                    rows={4}
                    className="form-textarea"
                    value={editingOccurrence?.description || ''}
                    onChange={(event) =>
                      setEditingOccurrence((current) => (current ? { ...current, description: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={editingOccurrence?.status || 'open'}
                    onChange={(event) =>
                      setEditingOccurrence((current) => (current ? { ...current, status: event.target.value } : null))
                    }
                  >
                    <option value="open">Aberta</option>
                    <option value="resolved">Resolvida</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setShowOccurrenceModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingOccurrence}>
                {isSavingOccurrence ? 'Salvando...' : 'Salvar Ocorrência'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      <div className={`modal-backdrop client-detail-modal-backdrop ${showProposalModal ? 'show' : ''}`}>
        <div className="modal modal-lg" style={{ maxWidth: '1240px' }}>














          <form onSubmit={handleSaveProposal} className="modal-form-flex">
            <div className="modal-header">
              <h3>{editingProposal?.id ? 'Editar Proposta' : 'Nova Proposta'}</h3>
              <button type="button" onClick={() => setShowProposalModal(false)} className="modal-close" aria-label="Fechar">
                <CloseIcon />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group full-width">
                  <h4 style={{ margin: 0, fontSize: '15px' }}>Dados da Proposta</h4>
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Título</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: Proposta Super Max 2025"
                    value={editingProposal?.title || ''}
                    onChange={(event) =>
                      setEditingProposal((current) => (current ? { ...current, title: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Valor total mensal <span className="req">*</span></label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    className="form-input"
                    placeholder="R$ 0,00"
                    value={proposalTotalValueInput}
                    onChange={(event) => setProposalTotalValueInput(formatCurrencyMask(event.target.value))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Validade da proposta <span className="req">*</span></label>
                  <input
                    required
                    type="date"
                    className="form-input"
                    value={String(editingProposal?.validity_date || '')}
                    onChange={(event) =>
                      setEditingProposal((current) => (current ? { ...current, validity_date: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={String(editingProposal?.status || 'em_analise')}
                    onChange={(event) =>
                      setEditingProposal((current) =>
                        current
                          ? {
                              ...current,
                              status: event.target.value,
                              closed_at: event.target.value === 'fechada' ? current.closed_at || '' : '',
                              start_date: event.target.value === 'fechada' ? current.start_date || '' : '',
                            }
                          : null,
                      )
                    }
                  >
                    {PROPOSAL_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                {editingProposal?.status === 'fechada' ? (
                  <>
                  <div className="form-group">
                    <label className="form-label">Data de fechamento <span className="req">*</span></label>
                    <input
                      required
                      type="date"
                      className="form-input"
                      value={String(editingProposal?.closed_at || '')}
                      onChange={(event) =>
                        setEditingProposal((current) => (current ? { ...current, closed_at: event.target.value } : null))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Data de inicio do contrato <span className="req">*</span></label>
                    <input
                      required
                      type="date"
                      className="form-input"
                      value={String(editingProposal?.start_date || '')}
                      onChange={(event) =>
                        setEditingProposal((current) => (current ? { ...current, start_date: event.target.value } : null))
                      }
                    />
                  </div>
                  </>
                ) : null}

              </div>

              <div style={{ marginTop: '28px' }}>
                <ServiceCardBuilder
                  items={proposalItems}
                  services={availableServices.map((service) => ({ id: service.id, name: service.name }))}
                  onChange={setProposalItems}
                />
              </div>

              <div className="form-grid" style={{ marginTop: '24px' }}>
                <div className="form-group full-width">
                  <label className="form-label">Observações</label>
                  <textarea
                    rows={3}
                    className="form-textarea"
                    value={editingProposal?.observations || ''}
                    onChange={(event) =>
                      setEditingProposal((current) =>
                        current ? { ...current, observations: event.target.value } : null,
                      )
                    }
                  />
                </div>
              </div>

              {editingProposal?.id ? (
                <div style={{ marginTop: '20px' }}>
                  <AuditFooter
                    createdByName={editingProposal.created_by_name}
                    createdAt={editingProposal.created_at}
                    updatedByName={editingProposal.updated_by_name}
                    updatedAt={editingProposal.updated_at}
                  />
                </div>
              ) : null}
            </div>

            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setShowProposalModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingProposal}>
                {isSavingProposal ? 'Salvando...' : 'Salvar Proposta'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      <div className={`modal-backdrop client-detail-modal-backdrop ${showContractModal ? 'show' : ''}`}>
        <div className="modal modal-lg" style={{ maxWidth: '1240px' }}>
          <div className="modal-header">
            <h3>{editingContract?.id ? 'Editar Contrato' : 'Novo Contrato'}</h3>
            <button type="button" onClick={() => setShowContractModal(false)} className="modal-close" aria-label="Fechar">
              <CloseIcon />
            </button>
          </div>

          <form onSubmit={handleSaveContract} className="modal-form-flex">
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">Proposta Vinculada</label>
                  <select
                    className="form-select"
                    value={String(editingContract?.source_proposal_id || '')}
                    onChange={(event) =>
                      setEditingContract((current) =>
                        current
                          ? { ...current, source_proposal_id: event.target.value ? Number(event.target.value) : null }
                          : null,
                      )
                    }
                  >
                    <option value="">Sem proposta vinculada</option>
                    {proposals.map((proposal) => (
                      <option key={proposal.id} value={proposal.id}>
                        {formatLinkedProposalLabel(proposal, proposal.closed_at)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Tipo de Contrato</label>
                  <select
                    className="form-select"
                    value={String(editingContract?.contract_category || 'fixed_contract')}
                    onChange={(event) =>
                      setEditingContract((current) => (current ? { ...current, contract_category: event.target.value } : null))
                    }
                  >
                    {CONTRACT_CATEGORY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Empresa a ser vinculada</label>
                  <select
                    className="form-select"
                    value={String(editingContract?.linked_company_id || '')}
                    onChange={(event) =>
                      setEditingContract((current) =>
                        current
                          ? { ...current, linked_company_id: event.target.value ? Number(event.target.value) : null }
                          : null,
                      )
                    }
                  >
                    <option value="">Selecione uma empresa</option>
                    {linkedCompanies.map((company) => (
                      <option key={company.company_id} value={company.company_id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Valor do contrato</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="form-input"
                    placeholder="R$ 0,00"
                    value={contractMonthlyValueInput}
                    onChange={(event) => setContractMonthlyValueInput(formatCurrencyMask(event.target.value))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={String(editingContract?.status || 'active')}
                    onChange={(event) =>
                      setEditingContract((current) => (current ? { ...current, status: event.target.value } : null))
                    }
                  >
                    {CONTRACT_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Início <span className="req">*</span></label>
                  <input
                    required
                    type="date"
                    className="form-input"
                    value={String(editingContract?.start_date || '')}
                    onChange={(event) =>
                      setEditingContract((current) => (current ? { ...current, start_date: event.target.value } : null))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Fim</label>
                  <input
                    type="date"
                    className="form-input"
                    value={String(editingContract?.end_date || '')}
                    onChange={(event) =>
                      setEditingContract((current) => (current ? { ...current, end_date: event.target.value } : null))
                    }
                  />
                </div>
              </div>

              <div style={{ marginTop: '28px' }}>
                <ServiceCardBuilder
                  items={contractItems}
                  services={availableServices.map((service) => ({ id: service.id, name: service.name }))}
                  onChange={setContractItems}
                />
              </div>
            </div>

            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setShowContractModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingContract}>
                {isSavingContract ? 'Salvando...' : 'Salvar Contrato'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {contactToDelete ? (
        <AlertDialog
          type="warning"
          title="Excluir contato"
          message={`Deseja excluir o contato "${contactToDelete.name}"?`}
          backdropClassName="client-detail-modal-backdrop"
          onClose={() => setContactToDelete(null)}
          onConfirm={() => void handleDeleteContact()}
        />
      ) : null}

      {proposalToDelete ? (
        <AlertDialog
          type="warning"
          title="Excluir proposta"
          message={`Deseja excluir "${proposalToDelete.title}"?`}
          backdropClassName="client-detail-modal-backdrop"
          onClose={() => setProposalToDelete(null)}
          onConfirm={() => void handleDeleteProposal()}
        />
      ) : null}

    </div>
  )
}

function CloseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
    </svg>
  )
}
