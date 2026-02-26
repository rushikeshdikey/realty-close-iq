'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import type { CallScreenState, CallSummaryResponse } from '@/types'

const initialState: CallScreenState = {
  isCallActive: false,
  durationSeconds: 0,
  transcript: '',
  currentChunk: '',
  detectedObjection: null,
  activeObjectionCard: null,
  checklist: {
    opened: false,
    budgetAsked: false,
    projectPresented: false,
    objectionHandled: false,
    siteVisitAsked: false,
    nextStepSet: false,
  },
  isMicActive: false,
  isGeneratingScript: false,
  callSessionId: null,
}

export function useCallSession(leadId: string) {
  const [state, setState] = useState<CallScreenState>(initialState)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Use refs to avoid stale closures in submitOutcome
  const transcriptRef = useRef('')
  const durationRef = useRef(0)
  const sessionIdRef = useRef<string | null>(null)
  const objectionsHistoryRef = useRef<string[]>([])

  // Keep refs in sync with state
  useEffect(() => {
    transcriptRef.current = state.transcript
    durationRef.current = state.durationSeconds
    sessionIdRef.current = state.callSessionId
  }, [state.transcript, state.durationSeconds, state.callSessionId])

  const startCall = useCallback(async () => {
    const res = await fetch('/api/v1/calls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    })
    const data = await res.json()

    objectionsHistoryRef.current = []
    sessionIdRef.current = data.id

    setState((prev) => ({
      ...prev,
      isCallActive: true,
      callSessionId: data.id,
      durationSeconds: 0,
      transcript: '',
    }))

    timerRef.current = setInterval(() => {
      setState((prev) => ({
        ...prev,
        durationSeconds: prev.durationSeconds + 1,
      }))
    }, 1000)
  }, [leadId])

  const stopCall = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setState((prev) => ({
      ...prev,
      isCallActive: false,
      isMicActive: false,
    }))
  }, [])

  const submitOutcome = useCallback(async (outcome: string, notes: string) => {
    const id = sessionIdRef.current
    if (!id) return

    await fetch(`/api/v1/calls/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        durationSeconds: durationRef.current,
        outcome,
        agentNotes: notes,
        transcript: transcriptRef.current,
        objectionsHit: Array.from(new Set(objectionsHistoryRef.current)),
      }),
    })
  }, [])

  const generateSummary = useCallback(async (): Promise<CallSummaryResponse | null> => {
    const id = sessionIdRef.current
    if (!id) return null

    const res = await fetch('/api/ai/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: id }),
    })

    if (!res.ok) return null
    return res.json()
  }, [])

  const appendTranscript = useCallback((chunk: string) => {
    setState((prev) => ({
      ...prev,
      transcript: prev.transcript + (prev.transcript ? '\n' : '') + chunk,
      currentChunk: chunk,
    }))
  }, [])

  const toggleChecklist = useCallback((key: keyof CallScreenState['checklist']) => {
    setState((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [key]: !prev.checklist[key] },
    }))
  }, [])

  const setObjection = useCallback((objection: string | null) => {
    if (objection) {
      objectionsHistoryRef.current.push(objection)
    }
    setState((prev) => ({ ...prev, detectedObjection: objection }))
  }, [])

  const setObjectionCard = useCallback((card: any) => {
    setState((prev) => ({ ...prev, activeObjectionCard: card, isGeneratingScript: false }))
  }, [])

  const setGeneratingScript = useCallback((generating: boolean) => {
    setState((prev) => ({ ...prev, isGeneratingScript: generating }))
  }, [])

  const setMicActive = useCallback((active: boolean) => {
    setState((prev) => ({ ...prev, isMicActive: active }))
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return {
    state,
    startCall,
    stopCall,
    submitOutcome,
    generateSummary,
    appendTranscript,
    toggleChecklist,
    setObjection,
    setObjectionCard,
    setGeneratingScript,
    setMicActive,
  }
}
