'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MagnifyingGlassIcon, PencilSquareIcon, SquaresPlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import IconActionButton from '@/components/ui/IconActionButton'
import { groupTemplateService, GroupTemplateItem } from '@/services/groupTemplateService'

export default function CpanelProfilesPage() {
  const router = useRouter()
  const [profiles, setProfiles] = useState<GroupTemplateItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [deletingProfile, setDeletingProfile] = useState<GroupTemplateItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      setProfiles(await groupTemplateService.list())
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao carregar perfis-modelo.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleDuplicate = async (id: number) => {
    await groupTemplateService.duplicate(id)
    await load()
  }

  const handleDelete = async () => {
    if (!deletingProfile) {
      return
    }

    try {
      setIsDeleting(true)
      setError(null)
      await groupTemplateService.remove(deletingProfile.id)
      setDeletingProfile(null)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao excluir perfil-modelo.')
    } finally {
      setIsDeleting(false)
    }
  }

  const filteredProfiles = profiles.filter((profile) => {
    const searchTerm = search.trim().toLowerCase()
    const name = typeof profile.name === 'string' ? profile.name : ''
    const description = typeof profile.description === 'string' ? profile.description : ''

    if (!searchTerm) {
      return true
    }

    return (
      name.toLowerCase().includes(searchTerm) ||
      description.toLowerCase().includes(searchTerm)
    )
  })

  return (
    <div>
      <div className="breadcrumb">Cpainel / Configurações Globais / Perfis-Modelo</div>

      <div className="page-header">
        <div>
          <h1>Perfis-Modelo</h1>
          <p>Templates globais de permissões usados como base na criação de empresas.</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => router.push('/cpanel/settings/profiles/novo')}>
            Novo Perfil-Modelo
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="table-card">
        {loading ? (
          <div className="empty-state"><p>Carregando perfis-modelo...</p></div>
        ) : (
          <>
            <div className="table-toolbar">
              <div className="search-box">
                <MagnifyingGlassIcon />
                <input
                  type="text"
                  placeholder="Buscar por nome do perfil..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            {filteredProfiles.length === 0 ? (
              <div className="empty-state">
                <p>Nenhum perfil-modelo encontrado.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '18%' }}>Nome do perfil</th>
                      <th style={{ width: '56%' }}>Descrição</th>
                      <th style={{ width: '12%' }}>Status</th>
                      <th style={{ width: '14%' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProfiles.map((profile) => (
                      <tr key={profile.id}>
                        <td className="table-profile-name">{profile.name || '-'}</td>
                        <td>{profile.description || '-'}</td>
                        <td>
                          <span className={`badge ${profile.is_active ? 'badge-active' : 'badge-inactive'}`}>
                            {profile.is_active ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <IconActionButton
                              tooltip="Editar perfil-modelo"
                              onClick={() => router.push(`/cpanel/settings/profiles/${profile.id}`)}
                            >
                              <PencilSquareIcon className="bi" />
                            </IconActionButton>
                            <IconActionButton
                              tooltip="Duplicar perfil-modelo"
                              onClick={() => void handleDuplicate(profile.id)}
                            >
                              <SquaresPlusIcon className="bi" />
                            </IconActionButton>
                            <IconActionButton
                              tooltip={
                                profile.can_delete === false
                                  ? 'Este perfil-modelo já foi utilizado em perfis de empresas e não pode ser excluído.'
                                  : 'Excluir perfil-modelo'
                              }
                              className={profile.can_delete === false ? 'btn-danger-outline is-disabled' : 'btn-danger-outline'}
                              aria-disabled={profile.can_delete === false}
                              disabled={isDeleting}
                              onClick={() => {
                                if (profile.can_delete === false) {
                                  return
                                }

                                setDeletingProfile(profile)
                              }}
                            >
                              <TrashIcon className="bi" />
                            </IconActionButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {deletingProfile ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <div className="modal-header">
              <h3>Excluir perfil-modelo</h3>
            </div>
            <div className="modal-body">
              <p>
                Confirma a exclusão do perfil-modelo <strong>{deletingProfile.name}</strong>?
              </p>
              <p>Esta ação só é permitida para perfis-modelo que ainda não foram utilizados.</p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setDeletingProfile(null)} disabled={isDeleting}>
                Cancelar
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void handleDelete()} disabled={isDeleting}>
                {isDeleting ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
