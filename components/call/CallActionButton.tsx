'use client'

import { useState } from 'react'
import { Phone, Loader2, AlertCircle } from 'lucide-react'

interface CallActionButtonProps {
  leadId: string
  leadName: string
  leadPhone: string
  variant?: 'icon' | 'button'
  size?: 'sm' | 'md'
  onCallStarted?: (sessionId: string) => void
}

export function CallActionButton({
  leadId,
  leadName,
  leadPhone,
  variant = 'icon',
  size = 'md',
  onCallStarted,
}: CallActionButtonProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCall = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    try {
      setIsLoading(true)
      setError('')

      // Initiate call
      const callResponse = await fetch(`/api/v1/telephony/initiate?leadId=${encodeURIComponent(leadId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId }),
      })

      const callData = await callResponse.json().catch(() => ({}))
      if (!callResponse.ok) {
        throw new Error(callData.error || callData.detail || 'Failed to initiate call')
      }

      const sessionId = callData.sessionId as string | undefined
      if (!sessionId) throw new Error('Call initiated but sessionId is missing')

      onCallStarted?.(sessionId)
      setIsLoading(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error initiating call'
      setError(message)
      setIsLoading(false)
      setTimeout(() => setError(''), 3000)
    }
  }

  if (variant === 'icon') {
    return (
      <button
        onClick={handleCall}
        disabled={isLoading}
        title={`Call ${leadName}`}
        className="p-2 hover:bg-green-50 rounded-lg text-green-600 hover:text-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Phone className="w-4 h-4" />
        )}
      </button>
    )
  }

  return (
    <div className="relative">
      <button
        onClick={handleCall}
        disabled={isLoading}
        className={`flex items-center gap-2 px-3 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
          size === 'sm' ? 'text-sm py-1.5 px-2' : 'text-base'
        }`}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Calling...</span>
          </>
        ) : (
          <>
            <Phone className="w-4 h-4" />
            <span>Call</span>
          </>
        )}
      </button>
      {error && (
        <div className="absolute top-full mt-2 right-0 z-10 bg-red-50 border border-red-200 rounded-lg p-2 text-sm text-red-700 whitespace-nowrap">
          <AlertCircle className="w-3 h-3 inline mr-1" />
          {error}
        </div>
      )}
    </div>
  )
}
