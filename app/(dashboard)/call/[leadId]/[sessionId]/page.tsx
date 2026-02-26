'use client'

import React, { useState, useCallback, useRef } from 'react'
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
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [showFollowUp, setShowFollowUp] = useState(false)
  const [showRecording, setShowRecording] = useState(false)
  const callStartTimeRef = useRef(Date.now())

  const mapOutcome = (raw: string | undefined): CallSummary['outcome'] => {
    const map: Record<string, CallSummary['outcome']> = {
      connected: 'completed',
      completed: 'completed',
      site_visit_fixed: 'scheduled',
      callback_requested: 'scheduled',
      rejected: 'objection',
      not_reachable: 'no_answer',
      wrong_number: 'no_answer',
      voicemail: 'voicemail',
    }
    return map[(raw || '').toLowerCase()] || 'completed'
  }

  const handleEndCall = useCallback(async (transcriptText: string) => {
    const durationSeconds = Math.round((Date.now() - callStartTimeRef.current) / 1000)

    // Try to get AI analysis from backend
    setIsAnalyzing(true)
    try {
      const analyzeRes = await fetch(`/api/calls/${params.sessionId}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: transcriptText,
          leadName: searchParams.name || 'Lead',
        }),
      })

      if (analyzeRes.ok) {
        const analysis = await analyzeRes.json()

        const summary: CallSummary = {
          sessionId: params.sessionId,
          leadName: searchParams.name || 'Lead',
          leadPhone: searchParams.phone || '',
          duration: durationSeconds,
          outcome: mapOutcome(analysis.outcome),
          sentiment: analysis.sentiment || 'neutral',
          objectionsDetected: analysis.objectionsHit || [],
          keyTakeaways: analysis.keyTakeaways || analysis.keyInsights || [],
          nextAction: analysis.nextAction || 'Follow up with lead',
          summary: analysis.summary || analysis.aiSummary || 'Call completed.',
          recordingUrl: analysis.recordingUrl,
          timestamp: new Date(),
        }

        setCallSummary(summary)
        setShowSummary(true)
        setIsAnalyzing(false)
        return
      }
    } catch (err) {
      console.error('Failed to analyze call:', err)
    }

    // Fallback: show basic summary if analysis fails
    setIsAnalyzing(false)
    const fallbackSummary: CallSummary = {
      sessionId: params.sessionId,
      leadName: searchParams.name || 'Lead',
      leadPhone: searchParams.phone || '',
      duration: durationSeconds,
      outcome: 'completed',
      sentiment: 'neutral',
      objectionsDetected: [],
      keyTakeaways: transcriptText
        ? ['Call transcript captured. AI analysis unavailable.']
        : ['No transcript captured during this call.'],
      nextAction: 'Review call and follow up with lead.',
      summary: transcriptText
        ? 'Call completed. Transcript was captured but AI analysis is currently unavailable.'
        : 'Call completed. No transcript was captured during this call.',
      timestamp: new Date(),
    }

    setCallSummary(fallbackSummary)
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
    router.push('/leads')
  }, [router])

  return (
    <>
      <ActiveCallView
        leadId={params.leadId}
        leadName={searchParams.name || 'Lead'}
        leadPhone={searchParams.phone || ''}
        agentName={searchParams.agent || 'Agent'}
        sessionId={params.sessionId}
        onEndCall={handleEndCall}
      />

      {/* Analyzing overlay */}
      {isAnalyzing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 text-center max-w-sm">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900">Analyzing Call</h3>
            <p className="text-sm text-gray-500 mt-2">
              AI is generating call summary and insights...
            </p>
          </div>
        </div>
      )}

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
