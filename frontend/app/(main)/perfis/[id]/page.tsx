'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import PermissionMatrixEditor from '@/components/permissions/PermissionMatrixEditor'
import { groupService, GroupPayload, PermissionPayloadItem, PermissionMatrixModuleItem } from '@/services/groupService'
import Tabs, { type TabsItem } from '@/components/ui/Tabs'

type PermissionState = Record<number, PermissionPayloadItem>

const emptyPermissionState = (modules: PermissionMatrixModuleItem[]): PermissionState =>
  modules.reduce<PermissionState>((acc, module) => {
    acc[module.id] = {
      module_id: module.id,
      slug: module.slug,
      can_view: module.permissions.can_view,
      can_create: module.permissions.can_create,
      can_update: module.permissions.can_update,
      can_delete: module.permissions.can_delete,
    }
    return acc
  }, {})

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
          setName(matrix.group.name)
          setDescription(matrix.group.description || '')
          setIsActive(matrix.group.is_active)
          setIsLocked((matrix.group.template?.slug || '').toLowerCase() === 'admin' || ['admin', 'administrador'].includes(matrix.group.name.toLowerCase()))
          setModules(matrix.modules)
          setPermissionState(emptyPermissionState(matrix.modules))
          return
        }

        const availableModules = await groupService.listPermissionModules()
        setModules(availableModules)
        setPermissionState(emptyPermissionState(availableModules))
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || 'Falha ao carregar perfil.')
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
        await groupService.updateGroup(savedId, payload)
      } else {
        const created = await groupService.createGroup(payload)
        savedId = created.id
      }

      await groupService.updateGroupPermissions(savedId, permissionList)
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
