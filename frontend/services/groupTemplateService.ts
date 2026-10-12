import { api } from './api'
import type { PermissionMatrixModuleItem, PermissionPayloadItem } from './groupService'

export interface GroupTemplateItem {
  id: number
  name: string
  slug: string
  description?: string | null
  is_active: boolean
  permissions_count?: number
  linked_groups_count?: number
  can_delete?: boolean
}

export interface GroupTemplateDetail extends GroupTemplateItem {
  permissions: Array<{
    id: number
    module_id: number
    can_view: boolean
    can_create: boolean
    can_update: boolean
    can_delete: boolean
    module?: {
      id: number
      name: string
      slug: string
      parent_id: number | null
      level: number
      is_permissionable: boolean
    }
  }>
  modules: PermissionMatrixModuleItem[]
}

export interface GroupTemplatePayload {
  name: string
  slug: string
  description?: string | null
  is_active: boolean
  permissions: PermissionPayloadItem[]
}

class GroupTemplateService {
  async list(): Promise<GroupTemplateItem[]> {
    const response = await api.get('/cpanel/group-templates')
    return Array.isArray(response.data?.data) ? response.data.data : []
  }

  async getById(id: number): Promise<GroupTemplateDetail> {
    const response = await api.get(`/cpanel/group-templates/${id}`)
    return response.data.data
  }

  async listModules(): Promise<PermissionMatrixModuleItem[]> {
    const response = await api.get('/cpanel/group-templates/modules')
    return Array.isArray(response.data?.data) ? response.data.data : []
  }

  async create(payload: GroupTemplatePayload): Promise<GroupTemplateItem> {
    const response = await api.post('/cpanel/group-templates', payload)
    return response.data.data
  }

  async update(id: number, payload: GroupTemplatePayload): Promise<GroupTemplateItem> {
    const response = await api.put(`/cpanel/group-templates/${id}`, payload)
    return response.data.data
  }

  async duplicate(id: number): Promise<GroupTemplateItem> {
    const response = await api.post(`/cpanel/group-templates/${id}/duplicate`)
    return response.data.data
  }

  async remove(id: number): Promise<void> {
    await api.delete(`/cpanel/group-templates/${id}`)
  }
}

export const groupTemplateService = new GroupTemplateService()
