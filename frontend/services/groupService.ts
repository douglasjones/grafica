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
  async getGroups(): Promise<GroupListItem[]> {
    const response = await api.get('/groups')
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
}

export const groupService = new GroupService()
