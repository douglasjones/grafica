'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import PermissionMatrixEditor from '@/components/permissions/PermissionMatrixEditor'
import { groupService, GroupPayload, GroupPermissionMatrixResponse, PermissionPayloadItem, PermissionMatrixModuleItem } from '@/services/groupService'
import Tabs, { type TabsItem } from '@/components/ui/Tabs'

type PermissionState = Record<number, PermissionPayloadItem>

type ModulePermissionFlags = PermissionMatrixModuleItem['permissions']

/**
 * Flags neutros usados quando o módulo chega sem o bloco `permissions`.
 *
 * GRAF-COM-B1-F3-SC-R15-FIX01 (defeito D-R15-01): o `GET /api/v1/modules`
 * devolvia o model cru, sem `permissions`, e a leitura direta
 * `module.permissions.can_view` estourava com `TypeError` — a matriz nascia
 * vazia e o perfil era gravado só com os módulos tocados à mão. O contrato foi
 * corrigido no backend; esta leitura defensiva é a rede de proteção para uma
 * resposta antiga, parcial ou em cache.
 */
const NO_PERMISSIONS: ModulePermissionFlags = {
  can_view: false,
  can_create: false,
  can_update: false,
  can_delete: false,
}

const readPermissionFlags = (module: PermissionMatrixModuleItem): Partial<ModulePermissionFlags> =>
  (module as { permissions?: Partial<ModulePermissionFlags> | null }).permissions ?? NO_PERMISSIONS

const emptyPermissionState = (modules: PermissionMatrixModuleItem[]): PermissionState =>
  (Array.isArray(modules) ? modules : []).reduce<PermissionState>((acc, module) => {
    const flags = readPermissionFlags(module)

    acc[module.id] = {
      module_id: module.id,
      slug: module.slug,
      can_view: Boolean(flags.can_view),
      can_create: Boolean(flags.can_create),
      can_update: Boolean(flags.can_update),
      can_delete: Boolean(flags.can_delete),
    }
    return acc
  }, {})

/**
 * Mensagem de falha de carregamento sem vazar texto técnico de JavaScript.
 *
 * Antes o `catch` mostrava `err.message` cru, então um erro de inicialização
 * chegava ao usuário como "Cannot read properties of undefined (reading
 * 'can_view')". Erros de API continuam exibindo a `message` do backend; qualquer
 * outra falha (rede, TypeError) vira texto acionável em pt-BR.
 */
const loadErrorMessage = (err: unknown): string => {
  const responseMessage = (err as { response?: { data?: { message?: unknown } } } | null)?.response?.data?.message

  if (typeof responseMessage === 'string' && responseMessage.trim() !== '') {
    return responseMessage
  }

  return 'Não foi possível carregar o perfil. Verifique sua conexão e tente novamente.'
}

/**
 * O perfil Administrador não é editável (mesma regra do backend: template
 * `admin` ou nome `admin`/`administrador`). Duplicada aqui só para travar a
 * tela antes da requisição.
 */
const isAdministratorProfile = (group: { name?: string | null; template?: { slug?: string | null } | null }): boolean => {
  const templateSlug = (group.template?.slug || '').toLowerCase()
  const groupName = (group.name || '').toLowerCase()

  return templateSlug === 'admin' || ['admin', 'administrador'].includes(groupName)
}

/**
 * Estado do formulário derivado do envelope canônico da matriz (`group` +
 * `modules`), devolvido tanto pelo `GET /groups/{id}/permissions` quanto pelo
 * `PUT /groups/{id}/profile`.
 */
const toFormState = (matrix: GroupPermissionMatrixResponse) => ({
  name: matrix.group.name,
  description: matrix.group.description || '',
  isActive: matrix.group.is_active,
  isLocked: isAdministratorProfile(matrix.group),
  modules: matrix.modules,
  permissions: emptyPermissionState(matrix.modules),
})

export default function PerfilPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id)
  const isEdit = id !== 'novo'
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [isLocked, setIsLocked] = useState(false)
  const [modules, setModules] = useState<PermissionMatrixModuleItem[]>([])
  const [permissionState, setPermissionState] = useState<PermissionState>({})
  const tabs: Array<TabsItem<'usuarios' | 'perfis'>> = [
    { key: 'usuarios', label: 'Usuários' },
    { key: 'perfis', label: 'Perfis de Acesso' },
  ]

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        if (isEdit) {
          const matrix = await groupService.getGroupPermissions(Number(id))
          const next = toFormState(matrix)
          setName(next.name)
          setDescription(next.description)
          setIsActive(next.isActive)
          setIsLocked(next.isLocked)
          setModules(next.modules)
          setPermissionState(next.permissions)
          return
        }

        const availableModules = await groupService.listPermissionModules()
        const safeModules = Array.isArray(availableModules) ? availableModules : []
        setModules(safeModules)
        setPermissionState(emptyPermissionState(safeModules))
      } catch (err: unknown) {
        setError(loadErrorMessage(err))
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [id, isEdit])

  const permissionList = useMemo(
    () => Object.values(permissionState).map((permission) => ({
      module_id: permission.module_id,
      slug: permission.slug,
      can_view: permission.can_view,
      can_create: permission.can_create,
      can_update: permission.can_update,
      can_delete: permission.can_delete,
    })),
    [permissionState]
  )

  const handleSubmit = async () => {
    try {
      setSaving(true)
      setError(null)

      const payload: GroupPayload = {
        name: name.trim(),
        description: description.trim() || null,
        is_active: isActive,
      }

      if (!payload.name) {
        setError('Informe o nome do perfil.')
        return
      }

      let savedId = Number(id)

      if (isEdit) {
        // R13 B1: metadados + matriz em **uma** requisição transacional. Antes
        // eram dois PUTs; se o segundo falhasse (por exemplo, 404 porque o
        // primeiro desativou o perfil), o nome novo ficava gravado com a matriz
        // antiga. O backend desfaz tudo junto e devolve o estado canônico.
        const saved = await groupService.saveGroupProfile(savedId, {
          ...payload,
          permissions: permissionList,
        })
        const next = toFormState(saved)
        setName(next.name)
        setDescription(next.description)
        setIsActive(next.isActive)
        setIsLocked(next.isLocked)
        setModules(next.modules)
        setPermissionState(next.permissions)
      } else {
        // Mesma garantia na criação: o perfil só existe se a matriz também foi
        // gravada (falha da matriz desfaz o INSERT do perfil).
        const created = await groupService.createGroup({
          ...payload,
          permissions: permissionList,
        })
        savedId = created.id
      }

      router.push('/perfis')
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao salvar perfil.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="breadcrumb">Administração / Perfis de Acesso</div>

      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Editar Perfil' : 'Novo Perfil'}</h1>
          <p>Configure os dados do perfil e a matriz de permissões por funcionalidade.</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/perfis')}>
            Voltar
          </button>
        </div>
      </div>

      <Tabs
        items={tabs}
        activeKey="perfis"
        onChange={(key) => {
          router.push(key === 'usuarios' ? '/usuarios' : '/perfis')
        }}
        ariaLabel="Navegação entre usuários e perfis"
      />

      {error ? <div className="alert alert-danger">{error}</div> : null}
      {isLocked ? <div className="alert alert-warning">O perfil Administrador não pode ser editado.</div> : null}
      {!loading && isEdit && !isActive && !isLocked ? (
        <div className="alert alert-warning" id="profile-inactive-notice" role="status">
          Este perfil está <strong>inativo</strong>: os usuários vinculados a ele não recebem as permissões da matriz.
          Selecione o status <strong>Ativo</strong> e clique em <strong>Salvar</strong> para reativá-lo.
        </div>
      ) : null}

      {loading ? (
        <div className="empty-state"><p>Carregando perfil...</p></div>
      ) : (
        <>
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Dados do perfil</h3>
                <p>Defina nome, descrição e status do perfil.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Nome</label>
                  <input className="form-input" value={name} disabled={isLocked} onChange={(event) => setName(event.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={isActive ? '1' : '0'} disabled={isLocked} onChange={(event) => setIsActive(event.target.value === '1')}>
                    <option value="1">Ativo</option>
                    <option value="0">Inativo</option>
                  </select>
                </div>
                <div className="form-group full-width">
                  <label className="form-label">Descrição</label>
                  <input className="form-input" value={description} disabled={isLocked} onChange={(event) => setDescription(event.target.value)} />
                </div>
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Matriz de permissões</h3>
                <p>Configure permissões por módulo e funcionalidade.</p>
              </div>
            </div>

            <div className="form-card-body">
              <PermissionMatrixEditor
                modules={modules}
                permissionState={permissionState}
                onChange={setPermissionState}
                disabled={isLocked}
              />
            </div>

            <div className="form-footer">
              <div className="form-footer-hint">Ao desligar Visualizar, as demais permissões são removidas automaticamente.</div>
              <div className="form-footer-actions">
                <button type="button" className="btn btn-ghost" onClick={() => router.push('/perfis')}>
                  Cancelar
                </button>
                <button type="button" className="btn btn-primary" disabled={saving || isLocked} onClick={() => void handleSubmit()}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
