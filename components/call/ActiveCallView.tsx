'use client'

import { useState, useCallback } from 'react'
import { CallPanel, CallState } from './CallPanel'
import { CallTranscript, TranscriptMessage } from './CallTranscript'
import { AIInsights, CallInsight } from './AIInsights'

interface ActiveCallViewProps {
  leadId: string
  leadName: string
  leadPhone: string
  agentName: string
  sessionId: string
  onEndCall: () => void
}

export function ActiveCallView({
  leadId,
  leadName,
  leadPhone,
  agentName,
  sessionId,
  onEndCall,
}: ActiveCallViewProps) {
  const [callState, setCallState] = useState<CallState>('dialing')
  const [duration, setDuration] = useState(0)
  const [isMicEnabled, setIsMicEnabled] = useState(true)
  const [isVolumeEnabled, setIsVolumeEnabled] = useState(true)
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([])
  const [insights, setInsights] = useState<CallInsight[]>([])
  const [isLoadingResponse, setIsLoadingResponse] = useState(false)

  const handleMicToggle = useCallback((enabled: boolean) => {
    setIsMicEnabled(enabled)
  }, [])

  const handleVolumeToggle = useCallback((enabled: boolean) => {
    setIsVolumeEnabled(enabled)
  }, [])

  const handleEndCall = useCallback(async () => {
    setCallState('ended')
    await onEndCall()
  }, [onEndCall])

  // Simulated incoming message (would be replaced with WebSocket in production)
  const addTranscriptMessage = useCallback(
    (speaker: 'agent' | 'lead', text: string, isPartial = false) => {
      const message: TranscriptMessage = {
        id: `msg-${Date.now()}-${Math.random()}`,
        speaker,
        text,
        timestamp: new Date(),
        isPartial,
      }
      setTranscript((prev) => [...prev, message])
    },
    []
  )

  // Simulated AI insight (would be from backend analysis in production)
  const addInsight = useCallback(
    (insight: Omit<CallInsight, 'timestamp'>) => {
      setInsights((prev) => [...prev, { ...insight, timestamp: new Date() }])
    },
    []
  )

  // Demo: Add simulated messages and insights (remove in production)
  // This would be replaced with real WebSocket data
  const setupDemoData = useCallback(() => {
    setTimeout(() => setCallState('ringing'), 1000)
    setTimeout(() => setCallState('connected'), 3000)

    setTimeout(
      () =>
        addTranscriptMessage(
          'lead',
          'Hello, is this about the property on Oak Street?'
        ),
      4000
    )

    setTimeout(
      () =>
        addInsight({
          type: 'milestone',
          message: 'Lead initiated conversation',
          severity: 'low',
        }),
      4500
    )

    setTimeout(
      () =>
        addTranscriptMessage('agent', 'Yes, thank you for calling! I have some exciting updates about that property.', false),
      6000
    )

    setTimeout(
      () =>
        addTranscriptMessage(
          'lead',
          'The price seems a bit high. What about the inspection results?',
          false
        ),
      8000
    )

    setTimeout(
      () =>
        addInsight({
          type: 'objection',
          message: 'Price objection detected',
          severity: 'medium',
          metadata: { keyword: 'price', confidence: 0.92 },
        }),
      8500
    )
  }, [addTranscriptMessage, addInsight])

  // Uncomment line below to enable demo data
  // useEffect(() => { setupDemoData() }, [])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-screen bg-gray-50 p-6">
      {/* Left Column: Call Panel */}
      <div className="lg:col-span-1">
        <CallPanel
          leadName={leadName}
          leadPhone={leadPhone}
          agentName={agentName}
          status={callState}
          durationSeconds={duration}
          onMicToggle={handleMicToggle}
          onVolumeToggle={handleVolumeToggle}
          onEndCall={handleEndCall}
          isMicEnabled={isMicEnabled}
          isVolumeEnabled={isVolumeEnabled}
        />
      </div>

      {/* Middle Column: Transcript */}
      <div className="lg:col-span-1">
        <CallTranscript
          messages={transcript}
          isLoading={isLoadingResponse}
        />
      </div>

      {/* Right Column: AI Insights */}
      <div className="lg:col-span-1">
        <AIInsights
          insights={insights}
          isLive={callState === 'connected'}
        />
      </div>
    </div>
  )
}
