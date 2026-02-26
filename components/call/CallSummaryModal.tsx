'use client'

import { CheckCircle, AlertCircle, Zap, MessageSquare, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface CallSummary {
  sessionId: string
  leadName: string
  leadPhone: string
  duration: number // in seconds
  outcome: 'completed' | 'scheduled' | 'objection' | 'no_answer' | 'voicemail'
  sentiment: 'positive' | 'neutral' | 'negative'
  objectionsDetected: string[]
  keyTakeaways: string[]
  nextAction: string
  summary: string
  recordingUrl?: string
  timestamp: Date
}

interface CallSummaryModalProps {
  summary: CallSummary
  onClose: () => void
  onScheduleFollowup?: () => void
  onSendSMS?: () => void
  onPlayRecording?: () => void
}

export function CallSummaryModal({
  summary,
  onClose,
  onScheduleFollowup,
  onSendSMS,
  onPlayRecording,
}: CallSummaryModalProps) {
  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}m ${secs}s`
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  }

  const outcomeConfig = {
    completed: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50', label: 'Completed' },
    scheduled: { icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50', label: 'Scheduled' },
    objection: { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50', label: 'Objection' },
    no_answer: { icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-50', label: 'No Answer' },
    voicemail: { icon: MessageSquare, color: 'text-gray-600', bg: 'bg-gray-50', label: 'Voicemail' },
  }

  const config = outcomeConfig[summary.outcome]
  const OutcomeIcon = config.icon

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className={`px-6 py-6 border-b border-gray-200 ${config.bg}`}>
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-full ${config.bg}`}>
              <OutcomeIcon className={`w-8 h-8 ${config.color}`} />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900">{config.label}</h2>
              <p className="text-sm text-gray-600 mt-1">
                {summary.leadName} • {summary.leadPhone}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Call Details */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">Duration</p>
              <p className="text-xl font-bold text-gray-900 mt-1">{formatDuration(summary.duration)}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">Sentiment</p>
              <p
                className={`text-xl font-bold mt-1 ${
                  summary.sentiment === 'positive'
                    ? 'text-green-600'
                    : summary.sentiment === 'negative'
                      ? 'text-red-600'
                      : 'text-gray-600'
                }`}
              >
                {summary.sentiment.charAt(0).toUpperCase() + summary.sentiment.slice(1)}
              </p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">Time</p>
              <p className="text-xl font-bold text-gray-900 mt-1">{formatTime(summary.timestamp)}</p>
            </div>
          </div>

          {/* Summary */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Call Summary</h3>
            <p className="text-gray-700 leading-relaxed">{summary.summary}</p>
          </div>

          {/* Objections */}
          {summary.objectionsDetected.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-orange-600" />
                Objections Detected
              </h3>
              <div className="space-y-2">
                {summary.objectionsDetected.map((objection, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
                    <div className="w-2 h-2 bg-orange-600 rounded-full flex-shrink-0"></div>
                    <p className="text-sm text-orange-900">{objection}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key Takeaways */}
          {summary.keyTakeaways.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Zap className="w-5 h-5 text-yellow-600" />
                Key Takeaways
              </h3>
              <div className="space-y-2">
                {summary.keyTakeaways.map((takeaway, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 bg-yellow-50 rounded-lg border border-yellow-100">
                    <div className="w-2 h-2 bg-yellow-600 rounded-full flex-shrink-0 mt-1.5"></div>
                    <p className="text-sm text-yellow-900">{takeaway}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Next Action */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Next Action
            </h3>
            <p className="text-blue-800 mt-2">{summary.nextAction}</p>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            {summary.recordingUrl && onPlayRecording && (
              <Button
                variant="outline"
                onClick={onPlayRecording}
                className="w-full"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Play Recording
              </Button>
            )}
            {onSendSMS && (
              <Button
                variant="outline"
                onClick={onSendSMS}
                className="w-full"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Send Follow-up SMS
              </Button>
            )}
            {onScheduleFollowup && (
              <Button
                onClick={onScheduleFollowup}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Schedule Follow-up
              </Button>
            )}
            <Button
              variant="outline"
              onClick={onClose}
              className="w-full"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
