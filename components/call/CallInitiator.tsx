'use client'

import { useState, useCallback, useEffect } from 'react'
import { Phone, Loader2, AlertCircle, CheckCircle } from 'lucide-react'
import type { ReactNode } from 'react'

interface CallInitiatorProps {
  leadId: string
  leadName: string
  leadPhone: string
  agentName?: string
  onCallStarted?: (sessionId: string) => void
  onError?: (error: string) => void
}

export type CallStatus = 'idle' | 'initiating' | 'ringing' | 'connected' | 'ended' | 'error'

export function CallInitiator({
  leadId,
  leadName,
  leadPhone,
  agentName = 'Agent',
  onCallStarted,
  onError,
}: CallInitiatorProps) {
  const [status, setStatus] = useState<CallStatus>('idle')
  const [error, setError] = useState<string>('')
  const [sessionId, setSessionId] = useState<string>('')
  const [callDuration, setCallDuration] = useState(0)

  const initiateCall = useCallback(async () => {
    try {
      setStatus('initiating')
      setError('')

      // Initiate call via telephony API
      const callResponse = await fetch(`/api/telephony/initiate?leadId=${encodeURIComponent(leadId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId }),
      })

      const callData = await callResponse.json().catch(() => ({}))
      if (!callResponse.ok) {
        throw new Error(callData.error || callData.detail || 'Failed to initiate call')
      }

      const sessionIdFromTelephony = callData.sessionId as string | undefined
      if (!sessionIdFromTelephony) {
        throw new Error('Call initiated but sessionId is missing')
      }

      setSessionId(sessionIdFromTelephony)
      setStatus('ringing')
      onCallStarted?.(sessionIdFromTelephony)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setError(message)
      setStatus('error')
      onError?.(message)
    }
  }, [leadId, onCallStarted, onError])

  const endCall = useCallback(async () => {
    try {
      if (sessionId) {
        // Hang up the call via Telnyx
        await fetch('/api/telephony/hangup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        })
        // Update call session metadata
        await fetch(`/api/calls/${sessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outcome: 'CONNECTED' }),
        })
      }
      setStatus('ended')
      setTimeout(() => {
        setStatus('idle')
        setSessionId('')
        setCallDuration(0)
      }, 2000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error ending call'
      setError(message)
      setStatus('error')
    }
  }, [sessionId])

  // Call duration timer
  useEffect(() => {
    if (status === 'connected') {
      const interval = setInterval(() => {
        setCallDuration((d) => d + 1)
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [status])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="space-y-4">
      {/* Call Card */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{leadName}</h3>
            <p className="text-sm text-gray-600 mt-1">{leadPhone}</p>
          </div>
          <CallStatusBadge status={status} />
        </div>

        {/* Status Display */}
        {status === 'ringing' && (
          <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-3">
            <div className="animate-pulse w-3 h-3 bg-blue-500 rounded-full"></div>
            <div>
              <p className="text-sm font-medium text-blue-900">Calling {leadName}...</p>
              <p className="text-xs text-blue-700">Waiting for answer</p>
            </div>
          </div>
        )}

        {status === 'connected' && (
          <div className="mb-6 p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-900">Connected</p>
                <p className="text-2xl font-mono font-bold text-green-700 mt-1">{formatDuration(callDuration)}</p>
              </div>
              <div className="w-12 h-12 bg-green-500 rounded-full animate-pulse" />
            </div>
          </div>
        )}

        {status === 'ended' && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <div>
              <p className="text-sm font-medium text-gray-900">Call ended</p>
              <p className="text-xs text-gray-600">Duration: {formatDuration(callDuration)}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 rounded-lg border border-red-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-900">Error</p>
              <p className="text-xs text-red-700 mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Call Controls */}
        <div className="flex gap-3">
          {status === 'idle' || status === 'initiating' || status === 'error' || status === 'ended' ? (
            <button
              onClick={initiateCall}
              disabled={status === 'initiating'}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {status === 'initiating' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Initiating...
                </>
              ) : (
                <>
                  <Phone className="w-5 h-5" />
                  Start Call
                </>
              )}
            </button>
          ) : status === 'ringing' || status === 'connected' ? (
            <button
              onClick={endCall}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition-colors"
            >
              <Phone className="w-5 h-5 rotate-90" />
              End Call
            </button>
          ) : null}
        </div>

        {/* Call Info */}
        <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-600">Lead</p>
            <p className="font-medium text-gray-900 mt-1">{leadName}</p>
          </div>
          <div>
            <p className="text-gray-600">Phone</p>
            <p className="font-medium text-gray-900 mt-1">{leadPhone}</p>
          </div>
          <div>
            <p className="text-gray-600">Agent</p>
            <p className="font-medium text-gray-900 mt-1">{agentName}</p>
          </div>
          <div>
            <p className="text-gray-600">Session</p>
            <p className="font-mono text-gray-700 mt-1 text-xs">{sessionId || '-'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function CallStatusBadge({ status }: { status: CallStatus }) {
  const statusConfig: Record<CallStatus, { bg: string; text: string; icon: ReactNode; label: string }> = {
    idle: { bg: 'bg-gray-100', text: 'text-gray-700', icon: <Phone className="w-4 h-4" />, label: 'Ready' },
    initiating: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: <Loader2 className="w-4 h-4 animate-spin" />, label: 'Initiating' },
    ringing: { bg: 'bg-blue-100', text: 'text-blue-700', icon: <Phone className="w-4 h-4 animate-pulse" />, label: 'Ringing' },
    connected: { bg: 'bg-green-100', text: 'text-green-700', icon: <Phone className="w-4 h-4" />, label: 'Connected' },
    ended: { bg: 'bg-gray-100', text: 'text-gray-700', icon: <CheckCircle className="w-4 h-4" />, label: 'Ended' },
    error: { bg: 'bg-red-100', text: 'text-red-700', icon: <AlertCircle className="w-4 h-4" />, label: 'Error' },
  }

  const config = statusConfig[status]

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 ${config.bg} ${config.text} rounded-full text-sm font-medium`}>
      {config.icon}
      {config.label}
    </div>
  )
}
