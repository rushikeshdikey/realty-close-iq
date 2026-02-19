'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import type { CallScreenState } from '@/types'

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

  const startCall = useCallback(async () => {
    // Create call session
    const res = await fetch('/api/calls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    })
    const data = await res.json()

    setState((prev) => ({
      ...prev,
      isCallActive: true,
      callSessionId: data.id,
      durationSeconds: 0,
    }))

    // Start timer
    timerRef.current = setInterval(() => {
      setState((prev) => ({
        ...prev,
        durationSeconds: prev.durationSeconds + 1,
      }))
    }, 1000)
  }, [leadId])

  const endCall = useCallback(async (outcome: string, notes: string) => {
    if (timerRef.current) clearInterval(timerRef.current)

    if (state.callSessionId) {
      await fetch(`/api/calls/${state.callSessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          durationSeconds: state.durationSeconds,
          outcome,
          agentNotes: notes,
          transcript: state.transcript,
          objectionsHit: state.detectedObjection ? [state.detectedObjection] : [],
        }),
      })
    }

    setState((prev) => ({
      ...prev,
      isCallActive: false,
    }))
  }, [state.callSessionId, state.durationSeconds, state.transcript, state.detectedObjection])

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
    setState((prev) => ({ ...prev, detectedObjection: objection }))
  }, [])

  const setObjectionCard = useCallback((card: any) => {
    setState((prev) => ({ ...prev, activeObjectionCard: card, isGeneratingScript: false }))
  }, [])

  const setGeneratingScript = useCallback((generating: boolean) => {
    setState((prev) => ({ ...prev, isGeneratingScript: generating }))
  }, [])

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return {
    state,
    startCall,
    endCall,
    appendTranscript,
    toggleChecklist,
    setObjection,
    setObjectionCard,
    setGeneratingScript,
  }
}
