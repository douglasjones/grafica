'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { NoSymbolIcon, PencilSquareIcon, SquaresPlusIcon } from '@heroicons/react/24/outline'
import { groupService, GroupListItem } from '@/services/groupService'
import Tabs, { type TabsItem } from '@/components/ui/Tabs'

export default function PerfisPage() {
  const router = useRouter()
  const [profiles, setProfiles] = useState<GroupListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingProfile, setDeletingProfile] = useState<GroupListItem | null>(null)
  const tabs: Array<TabsItem<'usuarios' | 'perfis'>> = [
    { key: 'usuarios', label: 'Usuários' },
    { key: 'perfis', label: 'Perfis de Acesso' },
  ]

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      // R13 B2: inclui os perfis inativos — sem eles na lista não há como abrir
      // o perfil e reativá-lo (o backend responde 200 para inativo no detalhe).
      setProfiles(await groupService.getGroups({ includeInactive: true }))
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao carregar perfis.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleDuplicate = async (id: number) => {
    await groupService.duplicateGroup(id)
    await load()
  }

  const handleDelete = async () => {
    if (!deletingProfile) return

    try {
      await groupService.deleteGroup(deletingProfile.id)
      setDeletingProfile(null)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao excluir perfil.')
    }
  }

  const isAdministratorProfile = (profile: GroupListItem) =>
    (profile.template?.slug || '').toLowerCase() === 'admin' || ['admin', 'administrador'].includes(profile.name.toLowerCase())

  // R13 B2: perfis inativos continuam listados (para reativação), mas o
  // administrador precisa ser avisado de que eles não liberam acesso.
  const inactiveProfilesCount = profiles.filter((profile) => !profile.is_active).length

  return (
    <div>
      <div className="breadcrumb">Administração / Perfis de Acesso</div>

      <div className="page-header">
        <div>
          <h1>Perfis de Acesso</h1>
          <p>Gerencie os perfis da empresa e ajuste as permissões por funcionalidade.</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => router.push('/perfis/novo')}>
            Novo Perfil
          </button>
        </div>
      </div>

      <Tabs
        items={tabs}
        activeKey="perfis"
        onChange={(key) => {
          if (key === 'usuarios') {
            router.push('/usuarios')
          }
        }}
        ariaLabel="Navegação entre usuários e perfis"
      />

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="table-card">
        <div className="table-toolbar">
          <strong>Perfis cadastrados</strong>
          {inactiveProfilesCount > 0 ? (
            <span className="form-hint" id="perfis-inactive-hint">
              {inactiveProfilesCount === 1
                ? '1 perfil inativo: abra o perfil e mude o status para Ativo para reativá-lo.'
                : `${inactiveProfilesCount} perfis inativos: abra o perfil e mude o status para Ativo para reativá-lo.`}
            </span>
          ) : null}
        </div>

        {loading ? (
          <div className="empty-state"><p>Carregando perfis...</p></div>
        ) : profiles.length === 0 ? (
          <div className="empty-state">
            <p>Nenhum perfil cadastrado.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nome do perfil</th>
                  <th>Baseado em</th>
                  <th>Usuários vinculados</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td>{profile.name}</td>
                    <td>{profile.template?.name || '-'}</td>
                    <td>{profile.users_count ?? 0}</td>
                    <td>
                      <span className={`badge ${profile.is_active ? 'badge-active' : 'badge-inactive'}`}>
                        {profile.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isAdministratorProfile(profile)}
                          title={isAdministratorProfile(profile) ? 'O perfil Administrador não pode ser editado.' : 'Editar perfil'}
                          onClick={() => router.push(`/perfis/${profile.id}`)}
                        >
                          <PencilSquareIcon className="bi" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={!profile.is_active}
                          title={profile.is_active ? 'Duplicar perfil' : 'Não é possível duplicar um perfil inativo. Reative-o antes de duplicar.'}
                          onClick={() => void handleDuplicate(profile.id)}
                        >
                          <SquaresPlusIcon className="bi" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={isAdministratorProfile(profile)}
                          title={isAdministratorProfile(profile) ? 'O perfil Administrador não pode ser excluído.' : 'Excluir perfil'}
                          onClick={() => setDeletingProfile(profile)}
                        >
                          <NoSymbolIcon className="bi" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deletingProfile ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <div className="modal-header">
              <h3>Excluir perfil</h3>
            </div>
            <div className="modal-body">
              <p>
                Confirma a exclusão do perfil <strong>{deletingProfile.name}</strong>?
              </p>
              <p>Se existirem usuários vinculados, o backend bloqueará a operação.</p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setDeletingProfile(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void handleDelete()}>
                Excluir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
