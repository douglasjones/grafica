'use client'

import { Fragment } from 'react'
import type { PermissionMatrixModuleItem, PermissionPayloadItem } from '@/services/groupService'

type PermissionFlag = 'can_view' | 'can_create' | 'can_update' | 'can_delete'
type PermissionState = Record<number, PermissionPayloadItem>

interface PermissionMatrixEditorProps {
  modules: PermissionMatrixModuleItem[]
  permissionState: PermissionState
  onChange: (next: PermissionState) => void
  disabled?: boolean
}

const createPermission = (module: PermissionMatrixModuleItem): PermissionPayloadItem => ({
  module_id: module.id,
  slug: module.slug,
  can_view: false,
  can_create: false,
  can_update: false,
  can_delete: false,
})

const normalizeRule = (permission: PermissionPayloadItem): PermissionPayloadItem => {
  const next = { ...permission }

  if (next.can_create || next.can_update || next.can_delete) {
    next.can_view = true
  }

  if (!next.can_view) {
    next.can_create = false
    next.can_update = false
    next.can_delete = false
  }

  return next
}

export default function PermissionMatrixEditor({
  modules,
  permissionState,
  onChange,
  disabled = false,
}: PermissionMatrixEditorProps) {
  const levelTwo = modules.filter((item) => item.level === 2)
  const levelThreeByParent = modules
    .filter((item) => item.level === 3)
    .reduce<Record<number, PermissionMatrixModuleItem[]>>((acc, item) => {
      const parentId = item.parent_id ?? 0
      if (!acc[parentId]) acc[parentId] = []
      acc[parentId].push(item)
      return acc
    }, {})

  const setPermission = (module: PermissionMatrixModuleItem, flag: PermissionFlag, value: boolean) => {
    const current = permissionState[module.id] ?? createPermission(module)
    const next = normalizeRule({
      ...current,
      [flag]: value,
    })

    onChange({
      ...permissionState,
      [module.id]: next,
    })
  }

  const setModuleColumn = (module: PermissionMatrixModuleItem, flag: PermissionFlag, value: boolean) => {
    const nextState = { ...permissionState }
    const currentModule = permissionState[module.id] ?? createPermission(module)
    nextState[module.id] = normalizeRule({
      ...currentModule,
      [flag]: value,
    })

    for (const child of levelThreeByParent[module.id] ?? []) {
      const currentChild = permissionState[child.id] ?? createPermission(child)
      nextState[child.id] = normalizeRule({
        ...currentChild,
        [flag]: value,
      })
    }

    onChange(nextState)
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Módulo / Funcionalidade</th>
            <th>Visualizar</th>
            <th>Registrar</th>
            <th>Editar</th>
            <th>Excluir</th>
          </tr>
        </thead>
        <tbody>
          {levelTwo.map((module) => {
            const modulePermission = permissionState[module.id] ?? createPermission(module)
            const children = levelThreeByParent[module.id] ?? []

            return (
              <Fragment key={module.id}>
                <tr style={{ background: 'var(--bg-hover)' }}>
                  <td style={{ fontWeight: 700 }}>{module.name}</td>
                  {(['can_view', 'can_create', 'can_update', 'can_delete'] as PermissionFlag[]).map((flag) => (
                    <td key={flag}>
                      <input
                        type="checkbox"
                        checked={modulePermission[flag]}
                        disabled={disabled}
                        onChange={(event) => setModuleColumn(module, flag, event.target.checked)}
                      />
                    </td>
                  ))}
                </tr>

                {children.map((child) => {
                  const childPermission = permissionState[child.id] ?? createPermission(child)

                  return (
                    <tr key={child.id}>
                      <td style={{ paddingLeft: 28, color: 'var(--text-secondary)' }}>{child.name}</td>
                      {(['can_view', 'can_create', 'can_update', 'can_delete'] as PermissionFlag[]).map((flag) => (
                        <td key={flag}>
                          <input
                            type="checkbox"
                            checked={childPermission[flag]}
                            disabled={disabled}
                            onChange={(event) => setPermission(child, flag, event.target.checked)}
                          />
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
