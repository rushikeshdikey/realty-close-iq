'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import type {
  AiDemoState,
  AiDemoStatus,
  AiDemoTurnMessage,
  AiDemoTurnResponse,
  AiDemoInitResponse,
  LeadPersona,
  ProjectContext,
} from '@/types/ai-demo'

const PAUSE_BETWEEN_TURNS_MS = 300
const MAX_TURNS = 10

const initialState: AiDemoState = {
  status: 'idle',
  sessionId: null,
  conversationHistory: [],
  turnNumber: 0,
  currentSpeaker: null,
  detectedObjections: [],
  leadPersona: null,
  projectContext: null,
  error: null,
  durationSeconds: 0,
  suggestedOutcome: null,
}

export function useAiDemoCall() {
  const [state, setState] = useState<AiDemoState>(initialState)

  const audioContextRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const pausedRef = useRef(false)
  const stoppedRef = useRef(false)

  // Refs to avoid stale closures in the loop
  const historyRef = useRef<AiDemoTurnMessage[]>([])
  const turnRef = useRef(0)
  const sessionIdRef = useRef<string | null>(null)
  const leadPersonaRef = useRef<LeadPersona | null>(null)
  const projectContextRef = useRef<ProjectContext | null>(null)
  const leadIdRef = useRef<string>('')

  const setStatus = useCallback((status: AiDemoStatus) => {
    setState((s) => ({ ...s, status }))
  }, [])

  const playAudio = useCallback(async (base64Audio: string): Promise<void> => {
    if (!base64Audio) {
      console.log('[AI-DEMO] No audio to play, skipping')
      return
    }

    console.log(`[AI-DEMO] Playing audio: base64 length=${base64Audio.length}`)

    return new Promise((resolve) => {
      try {
        const binaryString = atob(base64Audio)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
          audioContextRef.current = new AudioContext()
        }
        const ctx = audioContextRef.current

        // Resume AudioContext if suspended (browser autoplay policy)
        if (ctx.state === 'suspended') {
          ctx.resume()
        }

        ctx.decodeAudioData(bytes.buffer.slice(0)).then((buffer) => {
          console.log(`[AI-DEMO] Audio decoded: ${buffer.duration.toFixed(1)}s, ${buffer.sampleRate}Hz`)
          const source = ctx.createBufferSource()
          source.buffer = buffer
          source.connect(ctx.destination)
          source.onended = () => {
            console.log('[AI-DEMO] Audio playback ended')
            resolve()
          }
          source.start()
          sourceNodeRef.current = source
        }).catch((err) => {
          console.error('[AI-DEMO] Audio decode failed:', err)
          resolve()
        })
      } catch (err) {
        console.error('[AI-DEMO] Audio playback error:', err)
        resolve()
      }
    })
  }, [])

  const runNextTurn = useCallback(async () => {
    if (pausedRef.current || stoppedRef.current) return

    const turn = turnRef.current
    if (turn >= MAX_TURNS) {
      setState((s) => ({ ...s, status: 'completed' }))
      return
    }

    const speaker: 'lead' | 'agent' = turn % 2 === 0 ? 'lead' : 'agent'

    setState((s) => ({ ...s, status: 'generating', currentSpeaker: speaker }))

    try {
      const res = await fetch('/api/v1/calls/ai-demo/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: leadIdRef.current,
          sessionId: sessionIdRef.current,
          conversationHistory: historyRef.current,
          turnNumber: turn,
          speaker,
          leadPersona: leadPersonaRef.current,
          projectContext: projectContextRef.current,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to generate turn')
      }

      const data: AiDemoTurnResponse = await res.json()

      const newMessage: AiDemoTurnMessage = {
        role: speaker,
        text: data.text,
        timestamp: Date.now(),
      }

      historyRef.current = [...historyRef.current, newMessage]
      turnRef.current = turn + 1

      setState((s) => ({
        ...s,
        conversationHistory: historyRef.current,
        turnNumber: turnRef.current,
        detectedObjections: data.detectedObjection
          ? [...s.detectedObjections, data.detectedObjection]
          : s.detectedObjections,
        suggestedOutcome: data.suggestedOutcome || s.suggestedOutcome,
      }))

      // Play audio
      if (data.audio) {
        setState((s) => ({ ...s, status: 'playing-audio' }))
        await playAudio(data.audio)
      }

      // Check if conversation is over
      if (data.isConversationOver || stoppedRef.current) {
        setState((s) => ({ ...s, status: 'completed' }))
        return
      }

      // Pause between turns
      await new Promise((r) => setTimeout(r, PAUSE_BETWEEN_TURNS_MS))

      // Continue loop
      if (!pausedRef.current && !stoppedRef.current) {
        runNextTurn()
      }
    } catch (err: any) {
      setState((s) => ({
        ...s,
        status: 'error',
        error: err.message || 'Something went wrong',
      }))
    }
  }, [playAudio])

  const startDemo = useCallback(
    async (leadId: string) => {
      stoppedRef.current = false
      pausedRef.current = false
      leadIdRef.current = leadId
      historyRef.current = []
      turnRef.current = 0

      setState({ ...initialState, status: 'initializing' })

      try {
        const res = await fetch('/api/v1/calls/ai-demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadId }),
        })

        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || 'Failed to initialize demo')
        }

        const data: AiDemoInitResponse = await res.json()

        sessionIdRef.current = data.sessionId
        leadPersonaRef.current = data.leadPersona
        projectContextRef.current = data.projectContext

        setState((s) => ({
          ...s,
          status: 'running',
          sessionId: data.sessionId,
          leadPersona: data.leadPersona,
          projectContext: data.projectContext,
        }))

        // Start duration timer
        timerRef.current = setInterval(() => {
          setState((s) => ({
            ...s,
            durationSeconds: s.durationSeconds + 1,
          }))
        }, 1000)

        // Start the conversation loop
        runNextTurn()
      } catch (err: any) {
        setState((s) => ({
          ...s,
          status: 'error',
          error: err.message || 'Failed to start demo',
        }))
      }
    },
    [runNextTurn]
  )

  const pauseDemo = useCallback(() => {
    pausedRef.current = true
    setStatus('paused')
  }, [setStatus])

  const resumeDemo = useCallback(() => {
    pausedRef.current = false
    setStatus('running')
    runNextTurn()
  }, [setStatus, runNextTurn])

  const stopDemo = useCallback(() => {
    stoppedRef.current = true
    pausedRef.current = false
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop() } catch {}
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setState((s) => ({ ...s, status: 'completed' }))
  }, [])

  const saveSession = useCallback(
    async (outcome: string) => {
      if (!sessionIdRef.current) return

      const transcript = historyRef.current
        .map((m) => `${m.role === 'agent' ? 'Agent' : 'Lead'}: ${m.text}`)
        .join('\n')

      try {
        await fetch(`/api/calls/${sessionIdRef.current}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            durationSeconds: Math.round(
              (Date.now() - (historyRef.current[0]?.timestamp || Date.now())) / 1000
            ),
            transcript,
            outcome,
            objectionsHit: Array.from(new Set(state.detectedObjections)),
            agentNotes: 'AI Demo Call',
          }),
        })
      } catch (err) {
        console.error('Failed to save session:', err)
      }
    },
    [state.detectedObjections]
  )

  const generateSummary = useCallback(async () => {
    if (!sessionIdRef.current) return null

    try {
      const res = await fetch('/api/ai/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionIdRef.current }),
      })

      if (!res.ok) return null
      return await res.json()
    } catch {
      return null
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stoppedRef.current = true
      if (timerRef.current) clearInterval(timerRef.current)
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close()
      }
    }
  }, [])

  return {
    state,
    startDemo,
    pauseDemo,
    resumeDemo,
    stopDemo,
    saveSession,
    generateSummary,
  }
}
