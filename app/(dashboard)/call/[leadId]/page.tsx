'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Clock,
  AlertTriangle,
  CheckSquare,
  Square,
  Calendar,
  PhoneForwarded,
  ClipboardCheck,
  X,
  Loader2,
  Sparkles,
  User,
  FileText,
  MapPin,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { CallScreenState, AiBriefResponse, ObjectionScriptResponse, CallSummaryResponse } from '@/types'
import { getObjectionLabel } from '@/lib/objection-detector'
import { useCallSession } from '@/hooks/useCallSession'
import { useSarvamSTT } from '@/hooks/useSarvamSTT'
import { useSarvamTTS } from '@/hooks/useSarvamTTS'
import { useObjectionDetector } from '@/hooks/useObjectionDetector'

type CallOutcomeType =
  | 'CONNECTED'
  | 'NOT_REACHABLE'
  | 'CALLBACK_REQUESTED'
  | 'SITE_VISIT_FIXED'
  | 'REJECTED'
  | 'WRONG_NUMBER'

interface LeadInfo {
  id: string
  name: string
  phone: string
  email: string | null
  source: string
  budget: number | null
  configPref: string | null
  language: string
  status: string
  notes: string | null
  project: {
    id: string
    name: string
    location: string
  } | null
}

interface CallOutcomeModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (outcome: CallOutcomeType, notes: string) => void
  isSubmitting: boolean
}

function CallOutcomeModal({ isOpen, onClose, onSubmit, isSubmitting }: CallOutcomeModalProps) {
  const [selectedOutcome, setSelectedOutcome] = useState<CallOutcomeType>('CONNECTED')
  const [notes, setNotes] = useState('')

  const outcomes: { value: CallOutcomeType; label: string; color: string }[] = [
    { value: 'CONNECTED', label: 'Connected', color: 'bg-green-100 text-green-800 border-green-300' },
    { value: 'NOT_REACHABLE', label: 'Not Reachable', color: 'bg-gray-100 text-gray-800 border-gray-300' },
    { value: 'CALLBACK_REQUESTED', label: 'Callback Requested', color: 'bg-blue-100 text-blue-800 border-blue-300' },
    { value: 'SITE_VISIT_FIXED', label: 'Site Visit Fixed', color: 'bg-purple-100 text-purple-800 border-purple-300' },
    { value: 'REJECTED', label: 'Rejected', color: 'bg-red-100 text-red-800 border-red-300' },
    { value: 'WRONG_NUMBER', label: 'Wrong Number', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  ]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl animate-slide-up">
        <div className="flex items-center justify-between p-5 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Mark Call Outcome</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Outcome</label>
            <div className="grid grid-cols-2 gap-2">
              {outcomes.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setSelectedOutcome(o.value)}
                  className={`px-3 py-2.5 text-sm font-medium rounded-lg border transition-all ${
                    selectedOutcome === o.value
                      ? `${o.color} ring-2 ring-indigo-500`
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Agent Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Key points from the call..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
            />
          </div>
        </div>

        <div className="flex gap-3 p-5 border-t border-gray-200">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSubmit(selectedOutcome, notes)}
            disabled={isSubmitting}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Outcome'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function LiveCallScreen() {
  const params = useParams()
  const router = useRouter()
  const leadId = params.leadId as string
  const transcriptEndRef = useRef<HTMLDivElement>(null)

  // Page-level state
  const [lead, setLead] = useState<LeadInfo | null>(null)
  const [brief, setBrief] = useState<AiBriefResponse | null>(null)
  const [isBriefLoading, setIsBriefLoading] = useState(true)
  const [showOutcomeModal, setShowOutcomeModal] = useState(false)
  const [isSubmittingOutcome, setIsSubmittingOutcome] = useState(false)
  const [transcriptInput, setTranscriptInput] = useState('')
  const [postCallSummary, setPostCallSummary] = useState<CallSummaryResponse | null>(null)
  const [isSummaryLoading, setIsSummaryLoading] = useState(false)
  const [callEnded, setCallEnded] = useState(false)

  // === HOOKS ===

  // 1. Call session management
  const {
    state: callState,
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
  } = useCallSession(leadId)

  // 2. Objection detection
  const fetchObjectionScript = useCallback(async (objectionType: string) => {
    setGeneratingScript(true)
    try {
      const res = await fetch('/api/ai/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectionType, leadId }),
      })
      if (res.ok) {
        const data: ObjectionScriptResponse = await res.json()
        setObjectionCard(data)
        toggleChecklist('objectionHandled')
      }
    } catch (err) {
      console.error('Failed to fetch script:', err)
      setGeneratingScript(false)
    }
  }, [leadId, setGeneratingScript, setObjectionCard, toggleChecklist])

  const { scanTranscript } = useObjectionDetector({
    onObjectionDetected: (objectionType) => {
      setObjection(objectionType)
      fetchObjectionScript(objectionType)
    },
    cooldownMs: 10000,
  })

  // 3. Speech-to-Text
  const handleTranscriptChunk = useCallback(
    (text: string, _isFinal: boolean) => {
      if (text.trim()) {
        appendTranscript(text)
        scanTranscript(text)
      }
    },
    [appendTranscript, scanTranscript]
  )

  const {
    isListening,
    error: sttError,
    start: startSTT,
    stop: stopSTT,
  } = useSarvamSTT({
    languageCode: lead?.language || 'hi-IN',
    onTranscript: handleTranscriptChunk,
    onError: (err) => console.error('STT error:', err),
  })

  // 4. Text-to-Speech
  const { isPlaying: isTTSPlaying, play: playTTS, stop: stopTTS } = useSarvamTTS()

  // === EFFECTS ===

  // Fetch lead info
  useEffect(() => {
    async function fetchLead() {
      try {
        const res = await fetch(`/api/leads/${leadId}`)
        if (res.ok) {
          const data = await res.json()
          setLead(data)
        }
      } catch (err) {
        console.error('Failed to fetch lead:', err)
      }
    }
    fetchLead()
  }, [leadId])

  // Fetch AI brief
  useEffect(() => {
    async function fetchBrief() {
      setIsBriefLoading(true)
      try {
        const res = await fetch('/api/ai/brief', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadId }),
        })
        if (res.ok) {
          const data = await res.json()
          setBrief(data)
        }
      } catch (err) {
        console.error('Failed to fetch brief:', err)
      } finally {
        setIsBriefLoading(false)
      }
    }
    fetchBrief()
  }, [leadId])

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [callState.transcript])

  // === HANDLERS ===

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const formatBudget = (budget: number | null) => {
    if (!budget) return 'Not specified'
    if (budget >= 10000000) return `₹${(budget / 10000000).toFixed(2)} Cr`
    if (budget >= 100000) return `₹${(budget / 100000).toFixed(0)} L`
    return `₹${budget.toLocaleString('en-IN')}`
  }

  const handleStartCall = async () => {
    await startCall()
  }

  const handleToggleMic = async () => {
    if (isListening) {
      stopSTT()
      setMicActive(false)
    } else {
      await startSTT()
      setMicActive(true)
    }
  }

  const handleEndCall = () => {
    stopSTT()
    stopTTS()
    stopCall()
    setCallEnded(true)
    setShowOutcomeModal(true)
  }

  // Manual transcript fallback
  const handleTranscriptSubmit = () => {
    if (!transcriptInput.trim()) return
    appendTranscript(transcriptInput)
    scanTranscript(transcriptInput)
    setTranscriptInput('')
  }

  const handleOutcomeSubmit = async (outcome: CallOutcomeType, notes: string) => {
    setIsSubmittingOutcome(true)
    try {
      await submitOutcome(outcome, notes)
      setShowOutcomeModal(false)

      // Auto-generate post-call summary
      if (callState.transcript) {
        setIsSummaryLoading(true)
        try {
          const summary = await generateSummary()
          if (summary) {
            setPostCallSummary(summary)
            // Brief delay to show summary before navigating
            setTimeout(() => {
              router.push(`/leads/${leadId}`)
            }, 3000)
            return
          }
        } catch {
          // Summary generation failed, navigate anyway
        } finally {
          setIsSummaryLoading(false)
        }
      }

      router.push(`/leads/${leadId}`)
    } catch (err) {
      console.error('Failed to save outcome:', err)
    } finally {
      setIsSubmittingOutcome(false)
    }
  }

  const handleDismissObjection = () => {
    setObjection(null)
    setObjectionCard(null)
  }

  const checklistItems: { key: keyof CallScreenState['checklist']; label: string }[] = [
    { key: 'opened', label: 'Call Opened' },
    { key: 'budgetAsked', label: 'Budget Discussed' },
    { key: 'projectPresented', label: 'Project Presented' },
    { key: 'objectionHandled', label: 'Objection Handled' },
    { key: 'siteVisitAsked', label: 'Site Visit Asked' },
    { key: 'nextStepSet', label: 'Next Step Set' },
  ]

  // === POST-CALL SUMMARY SCREEN ===
  if (postCallSummary) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] -m-6 bg-gray-50">
        <div className="w-full max-w-xl bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-green-100 rounded-full">
              <Sparkles className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Call Summary Generated</h2>
              <p className="text-sm text-gray-500">AI analysis of your call with {lead?.name}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Summary</p>
              <p className="text-sm text-gray-800">{postCallSummary.summary}</p>
            </div>
            <div className="flex gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Buyer Sentiment</p>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                  postCallSummary.buyerSentiment === 'HOT' ? 'bg-red-100 text-red-800' :
                  postCallSummary.buyerSentiment === 'WARM' ? 'bg-amber-100 text-amber-800' :
                  postCallSummary.buyerSentiment === 'COLD' ? 'bg-blue-100 text-blue-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {postCallSummary.buyerSentiment}
                </span>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Next Action</p>
                <p className="text-sm text-gray-800">{postCallSummary.nextAction}</p>
              </div>
            </div>
            {postCallSummary.keyInsights.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Key Insights</p>
                <ul className="space-y-1">
                  {postCallSummary.keyInsights.map((insight, i) => (
                    <li key={i} className="text-sm text-gray-700 flex gap-2">
                      <span className="text-indigo-600 shrink-0">•</span>
                      {insight}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">Redirecting to lead page...</p>
            <button
              onClick={() => router.push(`/leads/${leadId}`)}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              View Lead
            </button>
          </div>
        </div>
      </div>
    )
  }

  // === SUMMARY LOADING SCREEN ===
  if (isSummaryLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] -m-6 bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Generating Call Summary</h2>
          <p className="text-sm text-gray-500">Analyzing your conversation with {lead?.name}...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] -m-6">
      {/* TOP BAR */}
      <div className="flex items-center justify-between px-6 py-3 bg-white border-b border-gray-200">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-gray-500" />
            <span className="font-semibold text-gray-900">{lead?.name || 'Loading...'}</span>
            {lead?.phone && (
              <span className="text-sm text-gray-500">{lead.phone}</span>
            )}
          </div>
          {lead?.project && (
            <span className="text-sm text-gray-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {lead.project.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {callState.isCallActive && (
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
              </span>
              <span className="text-sm font-medium text-red-600">LIVE</span>
              <span className="text-sm font-mono text-gray-600 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(callState.durationSeconds)}
              </span>
            </div>
          )}

          {!callState.isCallActive && !callState.callSessionId && !callEnded && (
            <button
              onClick={handleStartCall}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors"
            >
              <Phone className="w-4 h-4" />
              Start Call
            </button>
          )}

          {callState.isCallActive && (
            <>
              <button
                onClick={handleToggleMic}
                className={`p-2 rounded-lg transition-colors relative ${
                  isListening
                    ? 'bg-red-100 text-red-600'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
                title={isListening ? 'Stop mic' : 'Start mic'}
              >
                {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                {isListening && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                  </span>
                )}
              </button>
              <button
                onClick={handleEndCall}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
                End Call
              </button>
            </>
          )}
        </div>
      </div>

      {/* STT Error Banner */}
      {sttError && callState.isCallActive && (
        <div className="mx-6 mt-2 rounded-lg bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {sttError} — Use manual input below.
        </div>
      )}

      {/* MAIN CONTENT - 3 Column Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-3 border-r border-gray-200 overflow-y-auto bg-white p-4 space-y-4">
          {/* AI Brief */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-indigo-900">AI Brief</h3>
            </div>
            {isBriefLoading ? (
              <div className="flex items-center gap-2 text-sm text-indigo-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating brief...
              </div>
            ) : brief ? (
              <div className="space-y-2">
                {brief.points.map((point, i) => (
                  <p key={i} className="text-sm text-indigo-800 flex gap-2">
                    <span className="font-bold text-indigo-600 shrink-0">{i + 1}.</span>
                    {point}
                  </p>
                ))}
                {brief.suggestedOpener && (
                  <div className="mt-3 pt-3 border-t border-indigo-200">
                    <p className="text-xs font-medium text-indigo-600 mb-1">Suggested Opener</p>
                    <p className="text-sm text-indigo-800 italic">&ldquo;{brief.suggestedOpener}&rdquo;</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-indigo-600">Failed to load brief.</p>
            )}
          </div>

          {/* Lead Info Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <User className="w-4 h-4 text-gray-500" />
              Lead Info
            </h3>
            {lead ? (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-gray-500">Budget</dt>
                  <dd className="font-medium text-gray-900">{formatBudget(lead.budget)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Config</dt>
                  <dd className="font-medium text-gray-900">{lead.configPref || 'N/A'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Source</dt>
                  <dd className="font-medium text-gray-900">{lead.source}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Language</dt>
                  <dd className="font-medium text-gray-900">{lead.language}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Status</dt>
                  <dd className="font-medium text-gray-900">{lead.status.replace('_', ' ')}</dd>
                </div>
                {lead.notes && (
                  <div className="pt-2 border-t border-gray-100">
                    <dt className="text-gray-500 mb-1">Notes</dt>
                    <dd className="text-gray-700">{lead.notes}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading...
              </div>
            )}
          </div>
        </div>

        {/* CENTER COLUMN */}
        <div className="lg:col-span-6 flex flex-col overflow-hidden bg-gray-50">
          {/* Objection Card */}
          {callState.detectedObjection && (
            <div className="mx-4 mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="text-sm font-semibold text-amber-900">
                    {getObjectionLabel(callState.detectedObjection)} Detected
                  </span>
                </div>
                <button
                  onClick={handleDismissObjection}
                  className="p-1 hover:bg-amber-100 rounded"
                >
                  <X className="w-3.5 h-3.5 text-amber-600" />
                </button>
              </div>
              {callState.isGeneratingScript ? (
                <div className="flex items-center gap-2 text-sm text-amber-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating response scripts...
                </div>
              ) : callState.activeObjectionCard ? (
                <div className="space-y-3">
                  {callState.activeObjectionCard.scripts.map((script, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 border border-amber-200">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-xs font-medium text-amber-700 mb-1">{script.angle}</p>
                          <p className="text-sm text-gray-800">{script.script}</p>
                          <p className="text-xs text-indigo-600 mt-1.5 italic">
                            Follow-up: {script.followupQuestion}
                          </p>
                        </div>
                        <button
                          onClick={() => playTTS(script.script, lead?.language || 'hi-IN')}
                          disabled={isTTSPlaying}
                          className="ml-2 p-1.5 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors shrink-0"
                          title="Play aloud"
                        >
                          {isTTSPlaying ? (
                            <VolumeX className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {/* Live Transcript */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-gray-500" />
              <h3 className="text-sm font-semibold text-gray-700">Live Transcript</h3>
              {isListening && (
                <span className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                  </span>
                  Listening...
                </span>
              )}
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 min-h-[200px] max-h-full overflow-y-auto">
              {callState.transcript ? (
                <div className="space-y-1">
                  {callState.transcript.split('\n').map((line, i) => (
                    <p key={i} className="text-sm text-gray-700 leading-relaxed">
                      {line}
                    </p>
                  ))}
                  <div ref={transcriptEndRef} />
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-8">
                  {callState.isCallActive
                    ? isListening
                      ? 'Listening for speech...'
                      : 'Click the mic button to start transcription, or type below.'
                    : 'Start a call to begin transcription.'}
                </p>
              )}
            </div>
          </div>

          {/* Transcript Input (manual fallback + always available) */}
          {callState.isCallActive && (
            <div className="p-4 border-t border-gray-200 bg-white">
              {!isListening && (
                <p className="text-xs text-gray-400 mb-2">
                  {sttError ? 'Mic unavailable — ' : ''}Type to add transcript manually
                </p>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={transcriptInput}
                  onChange={(e) => setTranscriptInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleTranscriptSubmit()}
                  placeholder={isListening ? 'Or type here to add notes...' : 'Type transcript text...'}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <button
                  onClick={handleTranscriptSubmit}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Send
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-3 border-l border-gray-200 overflow-y-auto bg-white p-4 space-y-4">
          {/* Call Checklist */}
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <ClipboardCheck className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-gray-900">Call Checklist</h3>
            </div>
            <div className="space-y-2">
              {checklistItems.map((item) => (
                <button
                  key={item.key}
                  onClick={() => toggleChecklist(item.key)}
                  className="flex items-center gap-2.5 w-full text-left py-1.5 group"
                >
                  {callState.checklist[item.key] ? (
                    <CheckSquare className="w-4 h-4 text-green-600 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-300 group-hover:text-gray-400 shrink-0" />
                  )}
                  <span
                    className={`text-sm ${
                      callState.checklist[item.key]
                        ? 'text-green-700 line-through'
                        : 'text-gray-700'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Completion</span>
                <span className="font-medium text-gray-900">
                  {Object.values(callState.checklist).filter(Boolean).length}/6
                </span>
              </div>
              <div className="mt-1.5 w-full bg-gray-100 rounded-full h-1.5">
                <div
                  className="bg-indigo-600 h-1.5 rounded-full transition-all"
                  style={{
                    width: `${(Object.values(callState.checklist).filter(Boolean).length / 6) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Script Panel */}
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-gray-900">Scripts</h3>
            </div>
            {brief?.suggestedOpener ? (
              <div className="space-y-3">
                <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-200">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-xs font-medium text-indigo-600 mb-1">Opening Script</p>
                      <p className="text-sm text-gray-800">{brief.suggestedOpener}</p>
                    </div>
                    <button
                      onClick={() => playTTS(brief.suggestedOpener, lead?.language || 'hi-IN')}
                      disabled={isTTSPlaying}
                      className="ml-2 p-1.5 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-100 rounded-lg transition-colors shrink-0"
                      title="Play aloud"
                    >
                      {isTTSPlaying ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                {callState.activeObjectionCard?.scripts.map((script, i) => (
                  <div key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="text-xs font-medium text-gray-500 mb-1">{script.angle}</p>
                        <p className="text-sm text-gray-800">{script.script}</p>
                      </div>
                      <button
                        onClick={() => playTTS(script.script, lead?.language || 'hi-IN')}
                        disabled={isTTSPlaying}
                        className="ml-2 p-1.5 text-indigo-500 hover:text-indigo-700 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
                        title="Play aloud"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">
                Scripts will appear as the call progresses.
              </p>
            )}
          </div>

          {/* TTS Playing indicator */}
          {isTTSPlaying && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 flex items-center justify-between">
              <span className="text-sm text-indigo-700 flex items-center gap-2">
                <Volume2 className="w-4 h-4" />
                Playing audio...
              </span>
              <button
                onClick={stopTTS}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
              >
                Stop
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="flex items-center justify-between px-6 py-3 bg-white border-t border-gray-200">
        <div className="flex items-center gap-3">
          <button
            onClick={() => toggleChecklist('siteVisitAsked')}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
          >
            <Calendar className="w-4 h-4" />
            Schedule Visit
          </button>
          <button
            onClick={() => toggleChecklist('nextStepSet')}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <PhoneForwarded className="w-4 h-4" />
            Callback
          </button>
        </div>
        <button
          onClick={() => setShowOutcomeModal(true)}
          disabled={!callState.callSessionId}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ClipboardCheck className="w-4 h-4" />
          Mark Outcome
        </button>
      </div>

      {/* Outcome Modal */}
      <CallOutcomeModal
        isOpen={showOutcomeModal}
        onClose={() => setShowOutcomeModal(false)}
        onSubmit={handleOutcomeSubmit}
        isSubmitting={isSubmittingOutcome}
      />
    </div>
  )
}
