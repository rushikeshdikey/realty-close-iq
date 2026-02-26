'use client'

import { AlertCircle, TrendingUp, MessageCircle, CheckCircle, Clock } from 'lucide-react'

export interface CallInsight {
  type: 'objection' | 'sentiment' | 'action_item' | 'milestone'
  message: string
  timestamp: Date
  severity?: 'low' | 'medium' | 'high'
  metadata?: Record<string, any>
}

interface AIInsightsProps {
  insights: CallInsight[]
  isLive?: boolean
}

export function AIInsights({ insights, isLive = true }: AIInsightsProps) {
  const getIcon = (type: CallInsight['type']) => {
    switch (type) {
      case 'objection':
        return <AlertCircle className="w-5 h-5" />
      case 'sentiment':
        return <TrendingUp className="w-5 h-5" />
      case 'action_item':
        return <MessageCircle className="w-5 h-5" />
      case 'milestone':
        return <CheckCircle className="w-5 h-5" />
      default:
        return <Clock className="w-5 h-5" />
    }
  }

  const getColor = (type: CallInsight['type'], severity?: string) => {
    if (type === 'objection') {
      if (severity === 'high') return 'bg-red-50 border-red-200 text-red-700'
      if (severity === 'medium') return 'bg-orange-50 border-orange-200 text-orange-700'
      return 'bg-yellow-50 border-yellow-200 text-yellow-700'
    }
    if (type === 'sentiment') return 'bg-blue-50 border-blue-200 text-blue-700'
    if (type === 'action_item') return 'bg-purple-50 border-purple-200 text-purple-700'
    return 'bg-green-50 border-green-200 text-green-700'
  }

  const getLabel = (type: CallInsight['type']) => {
    const labels = {
      objection: 'Objection Detected',
      sentiment: 'Sentiment',
      action_item: 'Action Item',
      milestone: 'Call Milestone',
    }
    return labels[type]
  }

  const formatTime = (date: Date) => {
    const now = new Date()
    const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diffSeconds < 60) return `${diffSeconds}s ago`
    const diffMinutes = Math.floor(diffSeconds / 60)
    if (diffMinutes < 60) return `${diffMinutes}m ago`
    const diffHours = Math.floor(diffMinutes / 60)
    return `${diffHours}h ago`
  }

  return (
    <div className="flex flex-col h-full bg-white rounded-lg border border-gray-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">AI Insights</h3>
            <p className="text-sm text-gray-500 mt-1">Real-time call analysis</p>
          </div>
          {isLive && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-medium text-green-600">Live</span>
            </div>
          )}
        </div>
      </div>

      {/* Insights List */}
      <div className="flex-1 overflow-y-auto p-6 space-y-3">
        {insights.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-center">
            <div>
              <p className="text-gray-500">No insights yet</p>
              <p className="text-sm text-gray-400 mt-1">AI analysis will appear here as the call progresses</p>
            </div>
          </div>
        ) : (
          insights.map((insight, idx) => (
            <div
              key={idx}
              className={`flex gap-4 p-4 rounded-lg border-l-4 ${getColor(insight.type, insight.severity)}`}
            >
              <div className="flex-shrink-0 mt-0.5">{getIcon(insight.type)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-sm font-semibold">{getLabel(insight.type)}</span>
                  <span className="text-xs opacity-70">{formatTime(insight.timestamp)}</span>
                </div>
                <p className="text-sm">{insight.message}</p>
                {insight.metadata && Object.keys(insight.metadata).length > 0 && (
                  <div className="mt-2 text-xs space-y-1">
                    {Object.entries(insight.metadata).map(([key, value]) => (
                      <div key={key} className="opacity-75">
                        <span className="font-medium">{key}:</span> {String(value)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Summary */}
      {insights.length > 0 && (
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <div className="grid grid-cols-2 xs:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-gray-600">Total Insights</p>
              <p className="text-lg font-bold text-gray-900">{insights.length}</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Objections</p>
              <p className="text-lg font-bold text-red-600">
                {insights.filter((i) => i.type === 'objection').length}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Milestones</p>
              <p className="text-lg font-bold text-green-600">
                {insights.filter((i) => i.type === 'milestone').length}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Actions</p>
              <p className="text-lg font-bold text-purple-600">
                {insights.filter((i) => i.type === 'action_item').length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
