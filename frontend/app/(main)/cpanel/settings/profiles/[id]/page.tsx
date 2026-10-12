'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import PermissionMatrixEditor from '@/components/permissions/PermissionMatrixEditor'
import { groupTemplateService, GroupTemplatePayload } from '@/services/groupTemplateService'
import type { PermissionPayloadItem, PermissionMatrixModuleItem } from '@/services/groupService'

type PermissionState = Record<number, PermissionPayloadItem>

const permissionStateFromModules = (modules: PermissionMatrixModuleItem[]): PermissionState =>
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

export default function CpanelProfileEditPage() {
  const router = useRouter()
  const params = useParams()
  const rawId = params.id
  const id = Array.isArray(rawId) ? rawId[0] : rawId
  const isEdit = id !== 'novo'
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [modules, setModules] = useState<PermissionMatrixModuleItem[]>([])
  const [permissionState, setPermissionState] = useState<PermissionState>({})

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        if (!id) {
          setError('Perfil-modelo inválido.')
          return
        }

        if (isEdit) {
          const detail = await groupTemplateService.getById(Number(id))
          setName(detail.name)
          setSlug(detail.slug)
          setDescription(detail.description || '')
          setIsActive(detail.is_active)

          const mergedModules = (Array.isArray(detail.modules) ? detail.modules : []).map((module) => {
            const current = (Array.isArray(detail.permissions) ? detail.permissions : []).find(
              (permission) => permission.module_id === module.id
            )
            return {
              ...module,
              permissions: {
                can_view: current?.can_view ?? false,
                can_create: current?.can_create ?? false,
                can_update: current?.can_update ?? false,
                can_delete: current?.can_delete ?? false,
              },
            }
          })

          setModules(mergedModules)
          setPermissionState(permissionStateFromModules(mergedModules))
          return
        }

        const availableModules = await groupTemplateService.listModules()
        setModules(availableModules)
        setPermissionState(permissionStateFromModules(availableModules))
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || 'Falha ao carregar perfil-modelo.')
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

      const payload: GroupTemplatePayload = {
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim() || null,
        is_active: isActive,
        permissions: permissionList,
      }

      if (!payload.name || !payload.slug) {
        setError('Informe nome e slug do perfil-modelo.')
        return
      }

      if (isEdit) {
        await groupTemplateService.update(Number(id), payload)
      } else {
        await groupTemplateService.create(payload)
      }

      router.push('/cpanel/settings/profiles')
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao salvar perfil-modelo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="breadcrumb">Cpainel / Configurações Globais / Perfis-Modelo</div>

      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Editar Perfil-Modelo' : 'Novo Perfil-Modelo'}</h1>
          <p>Configure os dados e a matriz global de permissões.</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/cpanel/settings/profiles')}>
            Voltar
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {loading ? (
        <div className="empty-state"><p>Carregando perfil-modelo...</p></div>
      ) : (
        <>
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Dados do perfil</h3>
                <p>Defina nome, slug, descrição e status do perfil-modelo.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Nome</label>
                  <input className="form-input" value={name} onChange={(event) => setName(event.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Slug</label>
                  <input className="form-input" value={slug} onChange={(event) => setSlug(event.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={isActive ? '1' : '0'} onChange={(event) => setIsActive(event.target.value === '1')}>
                    <option value="1">Ativo</option>
                    <option value="0">Inativo</option>
                  </select>
                </div>
                <div className="form-group full-width">
                  <label className="form-label">Descrição</label>
                  <input className="form-input" value={description} onChange={(event) => setDescription(event.target.value)} />
                </div>
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Matriz de permissões</h3>
                <p>Configure a permissão global por módulo e funcionalidade.</p>
              </div>
            </div>
            <div className="form-card-body">
              {modules.length === 0 ? (
                <div className="empty-state"><p>Nenhum módulo carregado para a matriz.</p></div>
              ) : (
                <PermissionMatrixEditor modules={modules} permissionState={permissionState} onChange={setPermissionState} />
              )}
            </div>
            <div className="form-footer">
              <div className="form-footer-hint">Ao desligar Visualizar, as demais permissões são removidas automaticamente.</div>
              <div className="form-footer-actions">
                <button type="button" className="btn btn-ghost" onClick={() => router.push('/cpanel/settings/profiles')}>
                  Cancelar
                </button>
                <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void handleSubmit()}>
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
