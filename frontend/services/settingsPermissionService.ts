import api from './api'

interface ModulePermissionRecord {
  can_view: boolean
  can_create: boolean
  can_update: boolean
  can_delete: boolean
  module?: {
    slug?: string | null
  } | null
}

export interface SettingsPermissionFlags {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

const emptyPermissions = (): SettingsPermissionFlags => ({
  canView: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
})

export const settingsPermissionService = {
  async get(groupId: number | null | undefined): Promise<SettingsPermissionFlags> {
    if (!groupId) {
      return emptyPermissions()
    }

    const response = await api.get(`/groups/${groupId}/permissions`)
    const permissions = Array.isArray(response.data) ? response.data : []
    const settingsPermission = permissions.find((item: ModulePermissionRecord) => item?.module?.slug === 'settings')

    if (!settingsPermission) {
      return emptyPermissions()
    }

    return {
      canView: Boolean(settingsPermission.can_view),
      canCreate: Boolean(settingsPermission.can_create),
      canUpdate: Boolean(settingsPermission.can_update),
      canDelete: Boolean(settingsPermission.can_delete),
    }
  },
}

export default settingsPermissionService
