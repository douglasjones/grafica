'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { Cog6ToothIcon, ShieldCheckIcon, Squares2X2Icon, UsersIcon } from '@heroicons/react/24/outline'
import { useAuth } from '@/hooks/useAuth'
import { useCompany } from '@/hooks/useCompany'
import type { MenuItem } from '@/types/menu'

const roleLabels: Record<string, string> = {
  superadmin: 'Superadmin',
  admin: 'Administrador',
  user: 'Usuário',
}

type Shortcut = {
  name: string
  route: string
}

const collectShortcuts = (items: MenuItem[], collected: Shortcut[] = []): Shortcut[] => {
  items.forEach((item) => {
    if (item.route && item.route !== '/dashboard') {
      collected.push({ name: item.name, route: item.route })
    }

    if (item.children?.length) {
      collectShortcuts(item.children, collected)
    }
  })

  return collected
}

const iconFor = (route: string) => {
  if (route.startsWith('/usuarios') || route.startsWith('/perfis')) {
    return UsersIcon
  }

  if (route.startsWith('/cpanel')) {
    return ShieldCheckIcon
  }

  if (route.startsWith('/configuracoes')) {
    return Cog6ToothIcon
  }

  return Squares2X2Icon
}

const formatCnpj = (value?: string | null): string => {
  const digits = (value ?? '').replace(/\D/g, '')

  if (digits.length !== 14) {
    return value?.trim() ? value : '—'
  }

  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}

export default function DashboardPage() {
  const { user, menu } = useAuth()
  const { company, companies } = useCompany()

  const shortcuts = useMemo(() => {
    const unique = new Map<string, Shortcut>()

    collectShortcuts(menu).forEach((item) => {
      if (!unique.has(item.route)) {
        unique.set(item.route, item)
      }
    })

    return Array.from(unique.values())
  }, [menu])

  const userName = user?.ds_usuario ?? user?.name ?? '—'
  const roleLabel = user?.role ? roleLabels[user.role] ?? user.role : '—'

  return (
    <div>
      <div className="breadcrumb">Início</div>

      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral do núcleo SaaS da sua empresa.</p>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span>Empresa ativa</span>
          <h3>{company?.name ?? 'Empresa não definida'}</h3>
        </div>

        <div className="stat-card">
          <span>CNPJ</span>
          <h3>{formatCnpj(company?.cnpj)}</h3>
        </div>

        <div className="stat-card">
          <span>Usuário</span>
          <h3>{userName}</h3>
        </div>

        <div className="stat-card">
          <span>Perfil de acesso</span>
          <h3>{roleLabel}</h3>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span>Empresas vinculadas</span>
          <h3>{companies.length}</h3>
        </div>

        <div className="stat-card">
          <span>Áreas disponíveis</span>
          <h3>{shortcuts.length}</h3>
        </div>
      </div>

      <div className="form-card">
        <div className="form-card-header">
          <div>
            <h3>Áreas disponíveis</h3>
            <p>Acessos liberados para o seu perfil nesta empresa.</p>
          </div>
        </div>

        <div className="form-card-body">
          {shortcuts.length === 0 ? (
            <div className="empty-state">
              <Squares2X2Icon />
              <h3>Nenhuma área liberada</h3>
              <p>Solicite ao administrador da empresa a liberação dos acessos do seu perfil.</p>
            </div>
          ) : (
            <div className="form-grid">
              {shortcuts.map((shortcut) => {
                const Icon = iconFor(shortcut.route)

                return (
                  <Link key={shortcut.route} href={shortcut.route} className="btn btn-secondary">
                    <Icon className="bi" />
                    {shortcut.name}
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="alert alert-info">
        Este produto opera com o núcleo SaaS: autenticação, empresas (tenants), usuários, grupos e permissões,
        painel SaaS e provisionamento estrutural.
      </div>
    </div>
  )
}
