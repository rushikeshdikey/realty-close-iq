'use client'

import { formatDistanceToNow } from 'date-fns'
import { Phone, PhoneOff, Clock, User, MessageSquare } from 'lucide-react'

interface CallRecord {
  id: string
  leadName: string
  leadPhone: string
  status: 'connected' | 'missed' | 'rejected' | 'voicemail'
  durationSeconds?: number
  timestamp: Date
  agentName?: string
  notes?: string
}

interface CallHistoryProps {
  calls: CallRecord[]
  onCallSelect?: (call: CallRecord) => void
}

export function CallHistory({ calls, onCallSelect }: CallHistoryProps) {
  const formatDuration = (seconds?: number) => {
    if (!seconds) return '0s'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    if (mins === 0) return `${secs}s`
    return `${mins}m ${secs}s`
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected':
        return <Phone className="w-5 h-5 text-green-600" />
      case 'missed':
        return <PhoneOff className="w-5 h-5 text-gray-400" />
      case 'rejected':
        return <Phone className="w-5 h-5 text-red-600 rotate-90" />
      case 'voicemail':
        return <MessageSquare className="w-5 h-5 text-blue-600" />
      default:
        return <Phone className="w-5 h-5 text-gray-400" />
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'connected':
        return 'Connected'
      case 'missed':
        return 'Missed'
      case 'rejected':
        return 'Rejected'
      case 'voicemail':
        return 'Voicemail'
      default:
        return 'Unknown'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected':
        return 'bg-green-50 border-green-200'
      case 'missed':
        return 'bg-gray-50 border-gray-200'
      case 'rejected':
        return 'bg-red-50 border-red-200'
      case 'voicemail':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  if (calls.length === 0) {
    return (
      <div className="text-center py-12">
        <Phone className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-600 font-medium">No calls yet</p>
        <p className="text-sm text-gray-500 mt-1">Your call history will appear here</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {calls.map((call) => (
        <button
          key={call.id}
          onClick={() => onCallSelect?.(call)}
          className={`w-full text-left p-4 rounded-lg border transition-colors ${getStatusColor(call.status)} hover:shadow-sm`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="flex-shrink-0 mt-1">
                {getStatusIcon(call.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-semibold text-gray-900 truncate">{call.leadName}</p>
                  <span className="text-xs font-medium text-gray-600 whitespace-nowrap">
                    {getStatusLabel(call.status)}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-2">{call.leadPhone}</p>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  {call.durationSeconds !== undefined && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDuration(call.durationSeconds)}
                    </div>
                  )}
                  {call.agentName && (
                    <div className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {call.agentName}
                    </div>
                  )}
                  <span>
                    {formatDistanceToNow(call.timestamp, { addSuffix: true })}
                  </span>
                </div>
                {call.notes && (
                  <p className="text-sm text-gray-600 mt-2 line-clamp-2">{call.notes}</p>
                )}
              </div>
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
