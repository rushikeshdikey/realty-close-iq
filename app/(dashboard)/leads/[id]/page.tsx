import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { formatCurrency, getLeadStatusColor, getLeadSourceLabel } from '@/lib/utils'
import {
  Phone,
  ArrowLeft,
  Clock,
  Calendar,
  MessageSquare,
  User,
  Building,
  IndianRupee,
  Globe,
  Sparkles,
  Tag,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      project: true,
      agent: true,
      callSessions: {
        orderBy: { createdAt: 'desc' },
        include: { agent: true },
      },
      followUps: {
        orderBy: { dueAt: 'asc' },
      },
    },
  })

  if (!lead || lead.builderId !== user.builderId) {
    notFound()
  }

  const infoItems = [
    {
      label: 'Budget',
      value: lead.budget ? formatCurrency(lead.budget) : 'Not specified',
      icon: IndianRupee,
    },
    {
      label: 'Config Preference',
      value: lead.configPref || 'Not specified',
      icon: Building,
    },
    {
      label: 'Source',
      value: getLeadSourceLabel(lead.source),
      icon: Tag,
    },
    {
      label: 'Language',
      value: lead.language || 'hi-IN',
      icon: Globe,
    },
    {
      label: 'Project',
      value: lead.project?.name || 'Not assigned',
      icon: Building,
    },
    {
      label: 'Agent',
      value: lead.agent?.name || 'Unassigned',
      icon: User,
    },
  ]

  function formatDuration(seconds: number | null): string {
    if (!seconds) return '-'
    const min = Math.floor(seconds / 60)
    const sec = seconds % 60
    return `${min}m ${sec}s`
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/leads">
          <ArrowLeft className="w-4 h-4" />
          Back to Leads
        </Link>
      </Button>

      {/* Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-foreground">{lead.name}</h1>
                <Badge className={getLeadStatusColor(lead.status)}>
                  {lead.status.replace('_', ' ')}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {lead.phone}
                </span>
                {lead.email && <span>{lead.email}</span>}
              </div>
              {lead.notes && (
                <p className="text-sm text-muted-foreground mt-2">{lead.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button asChild className="bg-purple-600 hover:bg-purple-700">
                <Link href={`/call/${lead.id}/ai-demo`}>
                  <Sparkles className="w-4 h-4" />
                  AI Demo Call
                </Link>
              </Button>
              <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
                <Link href={`/call/${lead.id}`}>
                  <Phone className="w-4 h-4" />
                  Start Call
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {infoItems.map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <item.icon className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wide">
                  {item.label}
                </span>
              </div>
              <p className="text-sm font-medium text-foreground">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Call History */}
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold text-foreground">Call History</h2>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {lead.callSessions.length > 0 ? (
                lead.callSessions.map((call) => (
                  <div key={call.id} className="px-6 py-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {call.outcome.replace('_', ' ')}
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDuration(call.durationSeconds)}
                          </span>
                        </div>
                        {call.aiSummary && (
                          <p className="text-sm text-muted-foreground">{call.aiSummary}</p>
                        )}
                        {call.agentNotes && (
                          <p className="text-xs text-muted-foreground italic">
                            Note: {call.agentNotes}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          by {call.agent.name} on{' '}
                          {call.createdAt.toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No calls recorded yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Follow-ups */}
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold text-foreground">Follow-ups</h2>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {lead.followUps.length > 0 ? (
                lead.followUps.map((followUp) => {
                  const isOverdue = !followUp.done && new Date(followUp.dueAt) < new Date()
                  return (
                    <div key={followUp.id} className="px-6 py-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge
                              className={
                                followUp.done
                                  ? 'bg-green-100 text-green-700'
                                  : isOverdue
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-yellow-100 text-yellow-700'
                              }
                            >
                              {followUp.done ? 'Done' : isOverdue ? 'Overdue' : 'Pending'}
                            </Badge>
                            <span className="text-xs font-medium text-muted-foreground uppercase">
                              {followUp.type}
                            </span>
                          </div>
                          {followUp.message && (
                            <p className="text-sm text-muted-foreground">{followUp.message}</p>
                          )}
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Due{' '}
                            {followUp.dueAt.toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No follow-ups scheduled.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
