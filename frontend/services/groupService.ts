import { api } from './api'

export interface GroupListItem {
  id: number
  company_id: number
  group_template_id?: number | null
  name: string
  description?: string | null
  is_active: boolean
  users_count?: number
  template?: {
    id: number
    name: string
    slug: string
  } | null
}

export interface PermissionMatrixModuleItem {
  id: number
  name: string
  slug: string
  parent_id: number | null
  level: number
  is_permissionable: boolean
  permissions: {
    can_view: boolean
    can_create: boolean
    can_update: boolean
    can_delete: boolean
  }
  is_overridden: boolean
}

export interface GroupPermissionMatrixResponse {
  group: GroupListItem
  modules: PermissionMatrixModuleItem[]
}

export interface GroupPayload {
  name: string
  description?: string | null
  is_active: boolean
  group_template_id?: number | null
  /**
   * Matriz de permissões opcional na criação (R13 B1): quando presente, o
   * backend grava perfil e matriz na mesma transação.
   */
  permissions?: PermissionPayloadItem[]
}

/**
 * Payload do contrato composto de Perfis (R13 B1): metadados + matriz em um
 * único `PUT /groups/{id}/profile`.
 *
 * `permissions` é obrigatório de propósito: a lista enviada é o estado completo
 * desejado da matriz, e o backend calcula a diferença (módulo omitido é
 * revogado por *soft delete*).
 */
export interface GroupProfileSavePayload extends GroupPayload {
  permissions: PermissionPayloadItem[]
}

export interface PermissionPayloadItem {
  module_id: number
  slug?: string
  can_view: boolean
  can_create: boolean
  can_update: boolean
  can_delete: boolean
}

class GroupService {
  /**
   * Lista os perfis da empresa.
   *
   * `includeInactive` é usado só pela tela de Perfis (R13 B2), para que um
   * perfil desativado continue visível e possa ser aberto/reativado. O cadastro
   * de usuário segue sem pedir o parâmetro, logo não oferece perfil inativo.
   */
  async getGroups(options: { includeInactive?: boolean } = {}): Promise<GroupListItem[]> {
    const response = await api.get('/groups', {
      params: options.includeInactive ? { include_inactive: 1 } : undefined,
    })
    return Array.isArray(response.data?.data) ? response.data.data : []
  }

  async getGroupById(id: number): Promise<GroupListItem> {
    const response = await api.get(`/groups/${id}`)
    return response.data.data
  }

  async createGroup(data: GroupPayload): Promise<GroupListItem> {
    const response = await api.post('/groups', data)
    return response.data.data
  }

  async updateGroup(id: number, data: GroupPayload): Promise<GroupListItem> {
    const response = await api.put(`/groups/${id}`, data)
    return response.data.data
  }

  async deleteGroup(id: number): Promise<void> {
    await api.delete(`/groups/${id}`)
  }

  async duplicateGroup(id: number): Promise<GroupListItem> {
    const response = await api.post(`/groups/${id}/duplicate`)
    return response.data.data
  }

  async listPermissionModules(): Promise<PermissionMatrixModuleItem[]> {
    const response = await api.get('/modules')
    return Array.isArray(response.data?.data) ? response.data.data : []
  }

  async getGroupPermissions(id: number): Promise<GroupPermissionMatrixResponse> {
    const response = await api.get(`/groups/${id}/permissions`)
    return response.data.data
  }

  async updateGroupPermissions(id: number, permissions: PermissionPayloadItem[]): Promise<PermissionPayloadItem[]> {
    const response = await api.put(`/groups/${id}/permissions`, { permissions })
    return response.data.data
  }

  /**
   * R13 B1 — gravação composta: metadados + matriz em **uma** requisição
   * transacional.
   *
   * Antes a tela chamava `PUT /groups/{id}` e depois `PUT /groups/{id}/permissions`;
   * se a segunda falhasse (por exemplo, com o perfil já desativado pelo primeiro
   * `PUT`, que respondia 404), o perfil ficava com o nome novo e a matriz antiga.
   *
   * Devolve o estado canônico da matriz — o mesmo envelope do
   * `GET /groups/{id}/permissions` — para a tela reconciliar sem segunda chamada.
   */
  async saveGroupProfile(id: number, data: GroupProfileSavePayload): Promise<GroupPermissionMatrixResponse> {
    const response = await api.put(`/groups/${id}/profile`, data)
    return response.data.data
  }
}

export const groupService = new GroupService()
