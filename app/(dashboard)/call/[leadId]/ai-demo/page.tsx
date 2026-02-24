'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Phone,
  PhoneOff,
  Clock,
  AlertTriangle,
  Loader2,
  Sparkles,
  User,
  Bot,
  Play,
  Pause,
  Square,
  ArrowLeft,
  MapPin,
  MessageSquare,
  BarChart3,
  Volume2,
  Target,
  CheckCircle2,
} from 'lucide-react'
import { useAiDemoCall } from '@/hooks/useAiDemoCall'
import { getObjectionLabel } from '@/lib/objection-detector'
import { formatCurrency, getLeadSourceLabel } from '@/lib/utils'
import type { CallSummaryResponse } from '@/types'
import Link from 'next/link'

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
}

export default function AiDemoCallPage() {
  const params = useParams()
  const router = useRouter()
  const leadId = params.leadId as string

  const [lead, setLead] = useState<LeadInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<CallSummaryResponse | null>(null)
  const [generatingSummary, setGeneratingSummary] = useState(false)

  const transcriptEndRef = useRef<HTMLDivElement>(null)

  const {
    state,
    startDemo,
    pauseDemo,
    resumeDemo,
    stopDemo,
    saveSession,
    generateSummary,
  } = useAiDemoCall()

  // Fetch lead info
  useEffect(() => {
    async function fetchLead() {
      try {
        const res = await fetch(`/api/leads/${leadId}`)
        if (res.ok) {
          const data = await res.json()
          setLead(data)
        }
      } catch {
        // ignore
      } finally {
        setLoading(false)
      }
    }
    fetchLead()
  }, [leadId])

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [state.conversationHistory])

  // Auto-save and generate summary when completed
  useEffect(() => {
    if (state.status === 'completed' && state.sessionId && !summary && !generatingSummary) {
      setGeneratingSummary(true)
      const outcome = state.suggestedOutcome || 'CONNECTED'
      saveSession(outcome).then(() => {
        generateSummary().then((data) => {
          if (data) setSummary(data)
          setGeneratingSummary(false)
        })
      })
    }
  }, [state.status, state.sessionId, summary, generatingSummary, saveSession, generateSummary, state.suggestedOutcome])

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    )
  }

  if (!lead) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Lead not found</p>
      </div>
    )
  }

  const isActive = ['running', 'generating', 'playing-audio'].includes(state.status)

  return (
    <div className="h-[calc(100vh-2rem)] flex flex-col gap-4 p-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center gap-4">
          <Link href={`/leads/${leadId}`} className="text-gray-400 hover:text-gray-600">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold text-gray-900">{lead.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-medium text-purple-700">
                <Bot className="w-3 h-3" />
                AI DEMO
              </span>
            </div>
            <p className="text-sm text-gray-500">{lead.phone}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {isActive && (
            <>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-red-600 font-medium">LIVE</span>
              </div>
              <div className="flex items-center gap-1.5 text-sm text-gray-600">
                <Clock className="w-4 h-4" />
                {formatDuration(state.durationSeconds)}
              </div>
            </>
          )}

          {state.status === 'completed' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
              <CheckCircle2 className="w-4 h-4" />
              Call Ended
            </span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-12 gap-4 min-h-0">
        {/* Left Column — Lead Info + Persona */}
        <div className="col-span-3 flex flex-col gap-4 overflow-y-auto">
          {/* Lead Info */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <User className="w-4 h-4" />
              Lead Info
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Budget</span>
                <span className="font-medium">{lead.budget ? formatCurrency(lead.budget) : 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Config</span>
                <span className="font-medium">{lead.configPref || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Source</span>
                <span className="font-medium">{getLeadSourceLabel(lead.source)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Language</span>
                <span className="font-medium">{lead.language}</span>
              </div>
            </div>
          </div>

          {/* AI Persona Card */}
          {state.leadPersona && (
            <div className="bg-purple-50 rounded-xl border border-purple-200 p-4">
              <h3 className="text-sm font-semibold text-purple-700 mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                AI Lead Persona
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-purple-600">Age</span>
                  <span className="font-medium text-purple-800">{state.leadPersona.age}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-600">Profession</span>
                  <span className="font-medium text-purple-800">{state.leadPersona.profession}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-600">City</span>
                  <span className="font-medium text-purple-800">{state.leadPersona.city}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-600">Personality</span>
                  <span className="font-medium text-purple-800 capitalize">{state.leadPersona.personality}</span>
                </div>
                <div className="pt-2 border-t border-purple-200">
                  <span className="text-xs text-purple-600 font-medium">Assigned Objections:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {state.leadPersona.assignedObjections.map((obj) => (
                      <span
                        key={obj}
                        className="inline-flex items-center rounded-full bg-purple-200 px-2 py-0.5 text-xs text-purple-800"
                      >
                        {getObjectionLabel(obj)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Project Context */}
          {state.projectContext && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Project
              </h3>
              <div className="space-y-1 text-sm">
                <p className="font-medium">{state.projectContext.projectName}</p>
                <p className="text-gray-500">{state.projectContext.location}</p>
                <p className="text-gray-500">{state.projectContext.priceRange}</p>
                <p className="text-gray-500">{state.projectContext.configs.join(', ')}</p>
              </div>
            </div>
          )}
        </div>

        {/* Center Column — Conversation */}
        <div className="col-span-6 flex flex-col bg-white rounded-xl border border-gray-200 overflow-hidden">
          {/* Conversation Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {state.status === 'idle' && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-20 h-20 rounded-full bg-purple-100 flex items-center justify-center mb-4">
                  <Bot className="w-10 h-10 text-purple-600" />
                </div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">AI Agent Demo Call</h2>
                <p className="text-gray-500 max-w-md mb-6">
                  Watch CloseIQ&apos;s AI agent call {lead.name} and have a natural Hindi/Hinglish
                  conversation. The AI handles objections, pitches the property, and pushes for a site visit.
                </p>
                <button
                  onClick={() => startDemo(leadId)}
                  className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-8 py-3 text-base font-medium text-white hover:bg-purple-700 transition-colors shadow-lg shadow-purple-200"
                >
                  <Phone className="w-5 h-5" />
                  Start AI Demo Call
                </button>
              </div>
            )}

            {state.status === 'initializing' && (
              <div className="flex flex-col items-center justify-center h-full">
                <Loader2 className="w-8 h-8 animate-spin text-purple-600 mb-4" />
                <p className="text-gray-600">Setting up AI agent...</p>
              </div>
            )}

            {/* Chat Messages */}
            {state.conversationHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'agent' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                    msg.role === 'agent'
                      ? 'bg-indigo-600 text-white rounded-br-md'
                      : 'bg-gray-100 text-gray-900 rounded-bl-md'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    {msg.role === 'agent' ? (
                      <Bot className="w-3.5 h-3.5 opacity-70" />
                    ) : (
                      <User className="w-3.5 h-3.5 opacity-70" />
                    )}
                    <span className={`text-xs font-medium ${msg.role === 'agent' ? 'text-indigo-200' : 'text-gray-500'}`}>
                      {msg.role === 'agent' ? 'AI Agent (Priya)' : lead.name}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">{msg.text}</p>
                </div>
              </div>
            ))}

            {/* Generating indicator */}
            {state.status === 'generating' && (
              <div className={`flex ${state.currentSpeaker === 'agent' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`rounded-2xl px-4 py-3 ${
                    state.currentSpeaker === 'agent'
                      ? 'bg-indigo-100 rounded-br-md'
                      : 'bg-gray-100 rounded-bl-md'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
                    <span className="text-xs text-gray-500">
                      {state.currentSpeaker === 'agent' ? 'AI Agent is thinking...' : `${lead.name} is responding...`}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Playing audio indicator */}
            {state.status === 'playing-audio' && (
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1">
                  <Volume2 className="w-3.5 h-3.5 text-green-600 animate-pulse" />
                  <span className="text-xs text-green-700">Playing audio...</span>
                </div>
              </div>
            )}

            {/* Error */}
            {state.status === 'error' && (
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span className="text-sm text-red-700">{state.error}</span>
                </div>
              </div>
            )}

            <div ref={transcriptEndRef} />
          </div>

          {/* Bottom Controls */}
          <div className="border-t border-gray-200 p-4 flex items-center justify-center gap-3">
            {state.status === 'idle' || state.status === 'error' ? (
              <button
                onClick={() => startDemo(leadId)}
                className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-purple-700"
              >
                <Phone className="w-4 h-4" />
                {state.status === 'error' ? 'Retry Demo' : 'Start Demo'}
              </button>
            ) : isActive ? (
              <>
                {state.status !== 'paused' ? (
                  <button
                    onClick={pauseDemo}
                    className="inline-flex items-center gap-2 rounded-lg bg-yellow-100 px-4 py-2.5 text-sm font-medium text-yellow-800 hover:bg-yellow-200"
                  >
                    <Pause className="w-4 h-4" />
                    Pause
                  </button>
                ) : null}
                <button
                  onClick={stopDemo}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-100 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-200"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </button>
              </>
            ) : state.status === 'paused' ? (
              <>
                <button
                  onClick={resumeDemo}
                  className="inline-flex items-center gap-2 rounded-lg bg-green-100 px-4 py-2.5 text-sm font-medium text-green-700 hover:bg-green-200"
                >
                  <Play className="w-4 h-4" />
                  Resume
                </button>
                <button
                  onClick={stopDemo}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-100 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-200"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </button>
              </>
            ) : state.status === 'completed' ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    window.location.reload()
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-purple-100 px-4 py-2.5 text-sm font-medium text-purple-700 hover:bg-purple-200"
                >
                  <Sparkles className="w-4 h-4" />
                  Run Again
                </button>
                <Link
                  href={`/leads/${leadId}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-200"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Lead
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Column — Insights */}
        <div className="col-span-3 flex flex-col gap-4 overflow-y-auto">
          {/* Conversation Metrics */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              Metrics
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-900">{state.turnNumber}</p>
                <p className="text-xs text-gray-500">Turns</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-900">{formatDuration(state.durationSeconds)}</p>
                <p className="text-xs text-gray-500">Duration</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-600">{state.detectedObjections.length}</p>
                <p className="text-xs text-gray-500">Objections</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-600">
                  {state.suggestedOutcome === 'SITE_VISIT_FIXED' ? 'Yes' : state.suggestedOutcome === 'CALLBACK_REQUESTED' ? 'CB' : '-'}
                </p>
                <p className="text-xs text-gray-500">Site Visit</p>
              </div>
            </div>
          </div>

          {/* Objection Log */}
          {state.detectedObjections.length > 0 && (
            <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
              <h3 className="text-sm font-semibold text-amber-700 mb-3 flex items-center gap-2">
                <Target className="w-4 h-4" />
                Objections Detected
              </h3>
              <div className="space-y-2">
                {[...new Set(state.detectedObjections)].map((obj, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-lg bg-amber-100 px-3 py-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-sm text-amber-800 font-medium">
                      {getObjectionLabel(obj)}
                    </span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600 ml-auto" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary */}
          {generatingSummary && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                <span className="text-sm text-gray-600">Generating AI summary...</span>
              </div>
            </div>
          )}

          {summary && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                AI Call Summary
              </h3>
              <div className="space-y-3 text-sm">
                <p className="text-gray-700">{summary.summary}</p>

                <div className="flex items-center gap-2">
                  <span className="text-gray-500">Sentiment:</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      summary.buyerSentiment === 'HOT'
                        ? 'bg-red-100 text-red-700'
                        : summary.buyerSentiment === 'WARM'
                        ? 'bg-orange-100 text-orange-700'
                        : summary.buyerSentiment === 'COLD'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {summary.buyerSentiment}
                  </span>
                </div>

                {summary.keyInsights?.length > 0 && (
                  <div>
                    <p className="text-gray-500 mb-1">Key Insights:</p>
                    <ul className="list-disc list-inside text-gray-700 space-y-1">
                      {summary.keyInsights.map((insight, i) => (
                        <li key={i}>{insight}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {summary.nextAction && (
                  <div className="bg-indigo-50 rounded-lg p-3">
                    <p className="text-xs text-indigo-600 font-medium mb-1">Next Action:</p>
                    <p className="text-indigo-800">{summary.nextAction}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
