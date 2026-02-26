'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { DialerPad } from '@/components/call/DialerPad'

export function DialerClient() {
  const router = useRouter()

  const handleCall = async (phoneNumber: string) => {
    // First, try to find a lead by phone number
    const searchRes = await fetch(`/api/search?q=${encodeURIComponent(phoneNumber)}`)
    const searchData = searchRes.ok ? await searchRes.json() : { leads: [] }
    const matchedLead = searchData.leads?.[0]

    // Initiate call via telephony API
    const res = await fetch('/api/v1/telephony/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadId: matchedLead?.id,
        phoneNumber,
      }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to initiate call' }))
      throw new Error(err.error || 'Failed to initiate call')
    }

    const data = await res.json()
    toast.success('Call initiated!')

    // Navigate to call page
    const leadId = matchedLead?.id || 'unknown'
    const sessionId = data.sessionId || data.id || 'new'
    const params = new URLSearchParams({
      name: matchedLead?.name || phoneNumber,
      phone: phoneNumber,
    })
    router.push(`/call/${leadId}/${sessionId}?${params.toString()}`)
  }

  return <DialerPad onCall={handleCall} />
}
