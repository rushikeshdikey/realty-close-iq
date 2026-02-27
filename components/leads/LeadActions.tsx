'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { MessageSquare, Target, Zap, Send } from 'lucide-react'

interface LeadActionsProps {
  leadId: string
  leadName: string
  leadPhone: string
}

export function LeadActions({ leadId, leadName, leadPhone }: LeadActionsProps) {
  const [loading, setLoading] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function handleScore() {
    setLoading('score')
    setMessage(null)
    try {
      const res = await fetch(`/api/leads/${leadId}/score`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setMessage(`Score: ${data.score}/100`)
        // Refresh page to show updated score
        window.location.reload()
      } else {
        setMessage(data.error || 'Scoring failed')
      }
    } catch {
      setMessage('Failed to score lead')
    }
    setLoading(null)
  }

  async function handleSendBrochure() {
    setLoading('brochure')
    setMessage(null)
    try {
      const res = await fetch(`/api/whatsapp/send-brochure/${leadId}`, { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setMessage('Brochure sent via WhatsApp!')
      } else {
        setMessage(data.error || 'WhatsApp not configured')
      }
    } catch {
      setMessage('Failed to send brochure')
    }
    setLoading(null)
  }

  async function handleStartSequence() {
    setLoading('sequence')
    setMessage(null)
    try {
      const res = await fetch(`/api/leads/${leadId}/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, sequenceType: 'new_lead_no_call' }),
      })
      const data = await res.json()
      if (res.ok) {
        setMessage('Follow-up sequence started!')
        window.location.reload()
      } else {
        setMessage(data.error || 'Failed to start sequence')
      }
    } catch {
      setMessage('Failed to start sequence')
    }
    setLoading(null)
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="sm"
        onClick={handleScore}
        disabled={loading === 'score'}
        title="Score this lead"
      >
        <Target className="w-4 h-4" />
        {loading === 'score' ? '...' : 'Score'}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleSendBrochure}
        disabled={loading === 'brochure'}
        title="Send brochure via WhatsApp"
      >
        <Send className="w-4 h-4" />
        {loading === 'brochure' ? '...' : 'WhatsApp'}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleStartSequence}
        disabled={loading === 'sequence'}
        title="Start auto follow-up sequence"
      >
        <Zap className="w-4 h-4" />
        {loading === 'sequence' ? '...' : 'Sequence'}
      </Button>
      {message && (
        <span className="text-xs text-muted-foreground ml-2">{message}</span>
      )}
    </div>
  )
}
