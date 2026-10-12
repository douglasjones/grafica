'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import LoadingOverlay from '@/components/ui/LoadingOverlay'

export default function CpanelSettingsPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/cpanel/settings/profiles')
  }, [router])

  return <LoadingOverlay />
}
