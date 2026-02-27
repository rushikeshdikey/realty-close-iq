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
  Target,
  MapPin,
  Send,
  Zap,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LeadActions } from '@/components/leads/LeadActions'

function getScoreColor(score: number | null): string {
  if (score === null) return 'bg-gray-100 text-gray-600'
  if (score >= 80) return 'bg-green-100 text-green-700'
  if (score >= 60) return 'bg-yellow-100 text-yellow-700'
  if (score >= 40) return 'bg-orange-100 text-orange-700'
  return 'bg-red-100 text-red-700'
}

function getScoreLabel(score: number | null): string {
  if (score === null) return 'Not Scored'
  if (score >= 80) return 'Hot'
  if (score >= 60) return 'Warm'
  if (score >= 40) return 'Moderate'
  return 'Cold'
}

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
      siteVisits: {
        orderBy: { scheduledAt: 'desc' },
        include: { project: true },
      },
      followUpSequence: true,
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

      {/* Header with Lead Score */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-foreground">{lead.name}</h1>
                <Badge className={getLeadStatusColor(lead.status)}>
                  {lead.status.replace('_', ' ')}
                </Badge>
                {/* Lead Score Badge */}
                <Badge className={getScoreColor(lead.leadScore)}>
                  <Target className="w-3 h-3 mr-1" />
                  {lead.leadScore !== null ? `${lead.leadScore}/100` : 'Score'} — {getScoreLabel(lead.leadScore)}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {lead.phone}
                </span>
                {lead.email && <span>{lead.email}</span>}
                {lead.portalSource && (
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    via {lead.portalSource}
                  </span>
                )}
              </div>
              {lead.notes && (
                <p className="text-sm text-muted-foreground mt-2">{lead.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <LeadActions leadId={lead.id} leadName={lead.name} leadPhone={lead.phone} />
              <Button asChild className="bg-purple-600 hover:bg-purple-700">
                <Link href={`/call/${lead.id}/ai-demo`}>
                  <Sparkles className="w-4 h-4" />
                  AI Demo
                </Link>
              </Button>
              <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
                <Link href={`/call/${lead.id}`}>
                  <Phone className="w-4 h-4" />
                  Call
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

      {/* Score Breakdown (if scored) */}
      {lead.leadScore !== null && lead.scoreFactors && (
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Target className="w-5 h-5" />
              Lead Score Breakdown
            </h2>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {(() => {
                try {
                  const factors = JSON.parse(lead.scoreFactors as string)
                  const labels: Record<string, string> = {
                    budget_match: 'Budget Match',
                    engagement: 'Engagement',
                    recency: 'Recency',
                    source_quality: 'Source Quality',
                    status_progression: 'Status',
                    call_outcome_bonus: 'Call Outcome',
                  }
                  const maxes: Record<string, number> = {
                    budget_match: 25,
                    engagement: 20,
                    recency: 20,
                    source_quality: 15,
                    status_progression: 10,
                    call_outcome_bonus: 10,
                  }
                  return Object.entries(factors).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <span className="text-sm text-muted-foreground">{labels[key] || key}</span>
                      <span className="text-sm font-semibold">
                        {value as number}/{maxes[key] || '?'}
                      </span>
                    </div>
                  ))
                } catch {
                  return null
                }
              })()}
            </div>
          </CardContent>
        </Card>
      )}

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

        {/* Site Visits */}
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Site Visits
            </h2>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {lead.siteVisits.length > 0 ? (
                lead.siteVisits.map((visit) => {
                  const statusColors: Record<string, string> = {
                    SCHEDULED: 'bg-blue-100 text-blue-700',
                    CONFIRMED: 'bg-green-100 text-green-700',
                    COMPLETED: 'bg-gray-100 text-gray-700',
                    CANCELLED: 'bg-red-100 text-red-700',
                    NO_SHOW: 'bg-orange-100 text-orange-700',
                  }
                  return (
                    <div key={visit.id} className="px-6 py-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge className={statusColors[visit.status] || ''}>
                              {visit.status.replace('_', ' ')}
                            </Badge>
                            <span className="text-sm font-medium">{visit.project.name}</span>
                          </div>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {visit.scheduledAt.toLocaleDateString('en-IN', {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                          {visit.feedback && (
                            <p className="text-xs text-muted-foreground italic">{visit.feedback}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No site visits scheduled.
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

        {/* Follow-up Sequence */}
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Auto Follow-up Sequence
            </h2>
          </CardHeader>
          <CardContent className="p-6">
            {lead.followUpSequence ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge className={
                    lead.followUpSequence.status === 'ACTIVE'
                      ? 'bg-green-100 text-green-700'
                      : lead.followUpSequence.status === 'COMPLETED'
                        ? 'bg-gray-100 text-gray-700'
                        : 'bg-yellow-100 text-yellow-700'
                  }>
                    {lead.followUpSequence.status}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    Step {lead.followUpSequence.currentStep} / {lead.followUpSequence.totalSteps}
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-indigo-600 h-2 rounded-full transition-all"
                    style={{
                      width: `${(lead.followUpSequence.currentStep / lead.followUpSequence.totalSteps) * 100}%`,
                    }}
                  />
                </div>
                {/* Steps */}
                {lead.followUpSequence.steps && Array.isArray(lead.followUpSequence.steps) && (
                  <div className="space-y-2">
                    {(lead.followUpSequence.steps as any[]).map((step: any, idx: number) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-3 text-sm p-2 rounded ${
                          idx < lead.followUpSequence!.currentStep
                            ? 'bg-green-50 text-green-700'
                            : idx === lead.followUpSequence!.currentStep
                              ? 'bg-blue-50 text-blue-700 font-medium'
                              : 'text-muted-foreground'
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full bg-current/10 flex items-center justify-center text-xs font-bold">
                          {idx + 1}
                        </span>
                        <Badge variant="outline" className="text-xs">{step.type}</Badge>
                        <span className="flex-1 truncate">{step.message}</span>
                        <span className="text-xs">{step.delayHours}h</span>
                      </div>
                    ))}
                  </div>
                )}
                {lead.followUpSequence.nextActionAt && (
                  <p className="text-xs text-muted-foreground">
                    Next action: {lead.followUpSequence.nextActionAt.toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                )}
              </div>
            ) : (
              <div className="text-center text-sm text-muted-foreground py-4">
                No auto follow-up sequence active.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
