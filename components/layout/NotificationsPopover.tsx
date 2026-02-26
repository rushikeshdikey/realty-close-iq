'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Phone, Calendar, UserPlus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

interface Notification {
  recentCalls: {
    id: string
    createdAt: string
    outcome: string
    lead: { id: string; name: string }
  }[]
  dueFollowUps: {
    id: string
    dueAt: string
    type: string
    lead: { id: string; name: string }
  }[]
  newLeads: {
    id: string
    name: string
    phone: string
    createdAt: string
  }[]
}

export function NotificationsPopover() {
  const router = useRouter()
  const [data, setData] = useState<Notification | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/notifications')
      if (res.ok) setData(await res.json())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) fetchNotifications()
  }, [open, fetchNotifications])

  const totalCount = data
    ? data.recentCalls.length + data.dueFollowUps.length + data.newLeads.length
    : 0

  const navigate = (path: string) => {
    setOpen(false)
    router.push(path)
  }

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1) return 'just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  }

  const formatDueTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = date.getTime() - now.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 0) return 'overdue'
    if (diffMins < 60) return `in ${diffMins}m`
    const diffHours = Math.floor(diffMins / 60)
    return `in ${diffHours}h`
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-4 py-3 border-b">
          <h3 className="font-semibold text-sm">Notifications</h3>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        )}

        {!loading && data && totalCount === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            No notifications
          </p>
        )}

        {!loading && data && totalCount > 0 && (
          <div className="max-h-80 overflow-y-auto divide-y">
            {data.dueFollowUps.length > 0 && (
              <div className="p-2">
                <p className="text-xs font-medium text-muted-foreground px-2 py-1 uppercase tracking-wide">
                  Due Follow-ups
                </p>
                {data.dueFollowUps.map((fu) => (
                  <button
                    key={fu.id}
                    onClick={() => navigate(`/leads/${fu.lead.id}`)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-accent text-left"
                  >
                    <Calendar className="w-4 h-4 text-orange-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{fu.lead.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {fu.type} — {formatDueTime(fu.dueAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {data.recentCalls.length > 0 && (
              <div className="p-2">
                <p className="text-xs font-medium text-muted-foreground px-2 py-1 uppercase tracking-wide">
                  Recent Calls
                </p>
                {data.recentCalls.map((call) => (
                  <button
                    key={call.id}
                    onClick={() => navigate(`/leads/${call.lead.id}`)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-accent text-left"
                  >
                    <Phone className="w-4 h-4 text-blue-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{call.lead.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {call.outcome.replace('_', ' ')} — {formatTime(call.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {data.newLeads.length > 0 && (
              <div className="p-2">
                <p className="text-xs font-medium text-muted-foreground px-2 py-1 uppercase tracking-wide">
                  New Leads
                </p>
                {data.newLeads.map((lead) => (
                  <button
                    key={lead.id}
                    onClick={() => navigate(`/leads/${lead.id}`)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-accent text-left"
                  >
                    <UserPlus className="w-4 h-4 text-green-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{lead.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {lead.phone} — {formatTime(lead.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
