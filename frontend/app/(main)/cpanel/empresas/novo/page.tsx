'use client'

import CompanyForm from '@/components/cpanel/CompanyForm'

export default function CpanelNovaEmpresaPage() {
  return <CompanyForm mode="create" redirectToCnpjsAfterCreate />
}
