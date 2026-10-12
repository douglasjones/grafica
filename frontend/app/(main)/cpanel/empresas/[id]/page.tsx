'use client'

import { useParams } from 'next/navigation'
import CpanelCompanyEditor from '@/components/cpanel/CpanelCompanyEditor'

export default function CpanelEditarEmpresaPage() {
  const { id } = useParams<{ id: string }>()

  return <CpanelCompanyEditor companyId={Number(id)} />
}
