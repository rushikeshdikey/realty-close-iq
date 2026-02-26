'use client'

import React, { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ActiveCallView } from '@/components/call/ActiveCallView'
import { CallSummaryModal, CallSummary } from '@/components/call/CallSummaryModal'
import { ScheduleFollowUpDialog } from '@/components/call/ScheduleFollowUpDialog'
import { PlayRecordingDialog } from '@/components/call/PlayRecordingDialog'

interface CallPageProps {
  params: Promise<{
    leadId: string
    sessionId: string
  }>
  searchParams: Promise<{
    name?: string
    phone?: string
    agent?: string
  }>
}

export default function CallPage({ params: paramsPromise, searchParams: searchParamsPromise }: CallPageProps) {
  const params = React.use(paramsPromise)
  const searchParams = React.use(searchParamsPromise)
  const router = useRouter()
  const [showSummary, setShowSummary] = useState(false)
  const [callSummary, setCallSummary] = useState<CallSummary | null>(null)
  const [showFollowUp, setShowFollowUp] = useState(false)
  const [showRecording, setShowRecording] = useState(false)

  const handleEndCall = useCallback(async () => {
    // In production, this would call the backend API to finalize the call
    // and get AI analysis results

    // Mock summary data
    const mockSummary: CallSummary = {
      sessionId: params.sessionId,
      leadName: searchParams.name || 'Lead Name',
      leadPhone: searchParams.phone || '(555) 123-4567',
      duration: 245, // 4 minutes 5 seconds
      outcome: 'objection',
      sentiment: 'neutral',
      objectionsDetected: [
        'Price too high',
        'Timeline concerns - wants to wait until next quarter',
      ],
      keyTakeaways: [
        'Lead is interested but concerned about budget',
        'Prefers to schedule follow-up after 3 months',
        'Asked for property comparables in area',
      ],
      nextAction: 'Schedule follow-up call for January 2026. Send property comparables and market analysis to lead.',
      summary:
        'Lead expressed strong interest in the property but had concerns about pricing compared to similar properties. They prefer to wait until Q1 2026 to make a decision but asked to be kept informed of any price adjustments. Positive engagement overall with intent to follow up.',
      recordingUrl: 'https://api.example.com/recordings/session-12345.mp3',
      timestamp: new Date(),
    }

    setCallSummary(mockSummary)
    setShowSummary(true)
  }, [params.sessionId, searchParams])

  const handleScheduleFollowup = useCallback(() => {
    setShowFollowUp(true)
  }, [])

  const handleSendSMS = useCallback(() => {
    toast.info('SMS feature coming soon!')
  }, [])

  const handlePlayRecording = useCallback(() => {
    setShowRecording(true)
  }, [])

  const handleCloseSummary = useCallback(() => {
    setShowSummary(false)
    // Redirect to leads or dashboard
    router.push('/leads')
  }, [router])

  return (
    <>
      <ActiveCallView
        leadId={params.leadId}
        leadName={searchParams.name || 'Lead Name'}
        leadPhone={searchParams.phone || '(555) 123-4567'}
        agentName={searchParams.agent || 'AI Agent'}
        sessionId={params.sessionId}
        onEndCall={handleEndCall}
      />

      {showSummary && callSummary && (
        <CallSummaryModal
          summary={callSummary}
          onClose={handleCloseSummary}
          onScheduleFollowup={handleScheduleFollowup}
          onSendSMS={handleSendSMS}
          onPlayRecording={handlePlayRecording}
        />
      )}

      <ScheduleFollowUpDialog
        open={showFollowUp}
        onOpenChange={setShowFollowUp}
        leadId={params.leadId}
      />

      <PlayRecordingDialog
        open={showRecording}
        onOpenChange={setShowRecording}
        recordingUrl={callSummary?.recordingUrl}
      />
    </>
  )
}
