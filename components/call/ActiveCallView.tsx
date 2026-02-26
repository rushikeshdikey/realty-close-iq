'use client'

import { useCallback } from 'react'
import { CallPanel } from './CallPanel'
import { CallTranscript } from './CallTranscript'
import { AIInsights } from './AIInsights'
import { useTelephonyCall } from '@/hooks/useTelephonyCall'

interface ActiveCallViewProps {
  leadId: string
  leadName: string
  leadPhone: string
  agentName: string
  sessionId: string
  onEndCall: (transcriptText: string) => void
}

export function ActiveCallView({
  leadName,
  leadPhone,
  agentName,
  sessionId,
  onEndCall,
}: ActiveCallViewProps) {
  const {
    callState,
    transcript,
    insights,
    isConnected,
    fullTranscriptText,
    endCall,
  } = useTelephonyCall({ sessionId })

  const handleEndCall = useCallback(async () => {
    await endCall()
    onEndCall(fullTranscriptText)
  }, [endCall, onEndCall, fullTranscriptText])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-screen bg-gray-50 p-6">
      {/* Left Column: Call Panel */}
      <div className="lg:col-span-1">
        <CallPanel
          leadName={leadName}
          leadPhone={leadPhone}
          agentName={agentName}
          status={callState}
          onEndCall={handleEndCall}
        />
        {/* WebSocket connection indicator */}
        <div className="mt-3 flex items-center gap-2 text-xs text-gray-500 px-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-green-500' : 'bg-red-400'
            }`}
          />
          {isConnected ? 'Live connection active' : 'Connecting...'}
        </div>
      </div>

      {/* Middle Column: Transcript */}
      <div className="lg:col-span-1">
        <CallTranscript messages={transcript} />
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
