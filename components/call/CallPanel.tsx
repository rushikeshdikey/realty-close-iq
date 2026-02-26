'use client'

import { useState, useEffect } from 'react'
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  MessageSquare,
  Clock,
  User,
  AlertCircle,
} from 'lucide-react'

export type CallState = 'idle' | 'dialing' | 'ringing' | 'connected' | 'ended'

interface CallPanelProps {
  leadName: string
  leadPhone: string
  agentName: string
  status: CallState
  durationSeconds?: number
  onMicToggle?: (enabled: boolean) => void
  onVolumeToggle?: (enabled: boolean) => void
  onEndCall?: () => void
  isMicEnabled?: boolean
  isVolumeEnabled?: boolean
}

export function CallPanel({
  leadName,
  leadPhone,
  agentName,
  status,
  durationSeconds = 0,
  onMicToggle,
  onVolumeToggle,
  onEndCall,
  isMicEnabled = true,
  isVolumeEnabled = true,
}: CallPanelProps) {
  const [displayDuration, setDisplayDuration] = useState(durationSeconds)

  useEffect(() => {
    if (status === 'connected') {
      const interval = setInterval(() => {
        setDisplayDuration((d) => d + 1)
      }, 1000)
      return () => clearInterval(interval)
    } else {
      setDisplayDuration(durationSeconds)
    }
  }, [status, durationSeconds])

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  const statusConfig = {
    idle: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-600', label: 'Ready' },
    dialing: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-600', label: 'Dialing...' },
    ringing: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-600', label: 'Ringing...' },
    connected: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-600', label: 'Connected' },
    ended: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-600', label: 'Call Ended' },
  }

  const config = statusConfig[status]

  return (
    <div className={`rounded-lg border-2 p-6 ${config.bg} ${config.border}`}>
      {/* Status Bar */}
      <div className="mb-6 pb-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-2xl font-bold text-gray-900">{leadName}</h3>
            <p className="text-sm text-gray-600 mt-1">{leadPhone}</p>
          </div>
          <div className="text-right">
            <div className={`text-lg font-bold ${config.text}`}>
              {status === 'connected' ? formatDuration(displayDuration) : config.label}
            </div>
            <div className="text-sm text-gray-600 mt-1">
              {status === 'connected' && (
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Connected
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <User className="w-4 h-4" />
          <span>{agentName}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex gap-3">
        {/* Mic Control */}
        <button
          onClick={() => onMicToggle?.(!isMicEnabled)}
          className={`flex items-center justify-center w-14 h-14 rounded-full font-medium transition-colors ${
            isMicEnabled
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
          }`}
          title={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
        >
          {isMicEnabled ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
        </button>

        {/* Volume Control */}
        <button
          onClick={() => onVolumeToggle?.(!isVolumeEnabled)}
          className={`flex items-center justify-center w-14 h-14 rounded-full font-medium transition-colors ${
            isVolumeEnabled
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
          }`}
          title={isVolumeEnabled ? 'Mute speaker' : 'Unmute speaker'}
        >
          {isVolumeEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
        </button>

        {/* End Call */}
        {(status === 'connected' || status === 'ringing' || status === 'dialing') && (
          <button
            onClick={onEndCall}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors"
          >
            <PhoneOff className="w-5 h-5" />
            End Call
          </button>
        )}

        {/* Message */}
        <button
          className="flex items-center justify-center w-14 h-14 rounded-full bg-gray-200 text-gray-600 hover:bg-gray-300 font-medium transition-colors"
          title="Send message"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      </div>

      {/* Info Footer */}
      {status === 'connected' && (
        <div className="mt-6 pt-6 border-t border-gray-200">
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              Duration: {formatDuration(displayDuration)}
            </div>
            <div className="flex items-center gap-1">
              {isMicEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              {isMicEnabled ? 'Mic On' : 'Muted'}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
