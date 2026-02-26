'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { TranscriptMessage } from '@/components/call/CallTranscript'
import type { CallInsight } from '@/components/call/AIInsights'
import type { CallState } from '@/components/call/CallPanel'

interface UseTelephonyCallOptions {
  sessionId: string
  enabled?: boolean
}

interface UseTelephonyCallReturn {
  callState: CallState
  transcript: TranscriptMessage[]
  insights: CallInsight[]
  isConnected: boolean
  fullTranscriptText: string
  endCall: () => Promise<void>
}

export function useTelephonyCall({
  sessionId,
  enabled = true,
}: UseTelephonyCallOptions): UseTelephonyCallReturn {
  const [callState, setCallState] = useState<CallState>('dialing')
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([])
  const [insights, setInsights] = useState<CallInsight[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const retryCountRef = useRef(0)
  const pingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const fullTranscriptRef = useRef('')
  const mountedRef = useRef(true)

  const addTranscript = useCallback(
    (speaker: 'agent' | 'lead', text: string, isPartial = false) => {
      const msg: TranscriptMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        speaker,
        text,
        timestamp: new Date(),
        isPartial,
      }
      setTranscript((prev) => [...prev, msg])
      if (!isPartial) {
        fullTranscriptRef.current += `${speaker === 'agent' ? 'Agent' : 'Lead'}: ${text}\n`
      }
    },
    []
  )

  const addInsight = useCallback(
    (type: CallInsight['type'], message: string, severity?: CallInsight['severity'], metadata?: Record<string, any>) => {
      setInsights((prev) => [
        ...prev,
        { type, message, timestamp: new Date(), severity, metadata },
      ])
    },
    []
  )

  const connect = useCallback(async () => {
    if (!sessionId || !enabled) return

    try {
      // Get WebSocket URL from API
      const res = await fetch('/api/telephony/ws-url')
      if (!res.ok) return
      const { wsUrl } = await res.json()

      const ws = new WebSocket(`${wsUrl}/ws/call/${sessionId}`)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) return
        setIsConnected(true)
        retryCountRef.current = 0

        // Start ping interval
        pingIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }))
          }
        }, 30000)
      }

      ws.onmessage = (event) => {
        if (!mountedRef.current) return
        try {
          const data = JSON.parse(event.data)

          switch (data.type) {
            case 'call_status': {
              const status = data.status as string
              if (status === 'ringing') {
                setCallState('ringing')
                addInsight('milestone', 'Call is ringing', 'low')
              } else if (status === 'answered' || status === 'connected') {
                setCallState('connected')
                addInsight('milestone', 'Call connected', 'low')
              } else if (status === 'completed' || status === 'ended') {
                setCallState('ended')
                addInsight('milestone', `Call ended${data.hangupCause ? ` (${data.hangupCause})` : ''}`, 'low')
              }
              break
            }

            case 'transcript': {
              const text = data.text || data.transcript || ''
              if (text.trim()) {
                // Backend sends speaker field: 'agent' or 'lead'
                const speaker = (data.speaker === 'agent' ? 'agent' : 'lead') as 'agent' | 'lead'
                addTranscript(speaker, text, data.isPartial || false)
              }
              break
            }

            case 'objection_detected': {
              const objType = data.objectionType || data.objection || 'Unknown'
              addInsight(
                'objection',
                `Objection detected: ${objType}`,
                'medium',
                { type: objType, confidence: data.confidence }
              )
              break
            }

            case 'pong':
              // Keep-alive response, ignore
              break

            default:
              // Unknown event type
              break
          }
        } catch {
          // Non-JSON message, ignore
        }
      }

      ws.onclose = () => {
        if (!mountedRef.current) return
        setIsConnected(false)
        if (pingIntervalRef.current) {
          clearInterval(pingIntervalRef.current)
          pingIntervalRef.current = null
        }

        // Auto-reconnect if call not ended
        if (retryCountRef.current < 3) {
          retryCountRef.current++
          const delay = 1000 * Math.pow(2, retryCountRef.current - 1)
          setTimeout(() => {
            if (mountedRef.current) connect()
          }, delay)
        }
      }

      ws.onerror = () => {
        // onclose will fire after onerror
      }
    } catch {
      // Failed to connect
    }
  }, [sessionId, enabled, addTranscript, addInsight])

  // Connect on mount
  useEffect(() => {
    mountedRef.current = true
    connect()

    return () => {
      mountedRef.current = false
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  // Stop reconnecting after call ends
  useEffect(() => {
    if (callState === 'ended') {
      retryCountRef.current = 999 // prevent reconnection
    }
  }, [callState])

  const endCall = useCallback(async () => {
    try {
      await fetch('/api/telephony/hangup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
    } catch {
      // Even if hangup fails, mark as ended locally
    }
    setCallState('ended')
  }, [sessionId])

  return {
    callState,
    transcript,
    insights,
    isConnected,
    fullTranscriptText: fullTranscriptRef.current,
    endCall,
  }
}
