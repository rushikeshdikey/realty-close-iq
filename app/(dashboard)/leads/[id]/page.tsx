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

export default async function LeadDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const lead = await prisma.lead.findUnique({
    where: { id: params.id },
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
      <Link
        href="/leads"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Leads
      </Link>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{lead.name}</h1>
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-full ${getLeadStatusColor(lead.status)}`}
              >
                {lead.status.replace('_', ' ')}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {lead.phone}
              </span>
              {lead.email && <span>{lead.email}</span>}
            </div>
            {lead.notes && (
              <p className="text-sm text-gray-600 mt-2">{lead.notes}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/call/${lead.id}/ai-demo`}
              className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-purple-700 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              AI Demo Call
            </Link>
            <Link
              href={`/call/${lead.id}`}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              <Phone className="w-4 h-4" />
              Start Call
            </Link>
          </div>
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {infoItems.map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-xl border border-gray-200 p-4"
          >
            <div className="flex items-center gap-2 text-gray-400 mb-1">
              <item.icon className="w-4 h-4" />
              <span className="text-xs font-medium uppercase tracking-wide">
                {item.label}
              </span>
            </div>
            <p className="text-sm font-medium text-gray-900">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Call History */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Call History</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {lead.callSessions.length > 0 ? (
              lead.callSessions.map((call) => (
                <div key={call.id} className="px-6 py-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {call.outcome.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDuration(call.durationSeconds)}
                        </span>
                      </div>
                      {call.aiSummary && (
                        <p className="text-sm text-gray-600">{call.aiSummary}</p>
                      )}
                      {call.agentNotes && (
                        <p className="text-xs text-gray-400 italic">
                          Note: {call.agentNotes}
                        </p>
                      )}
                      <p className="text-xs text-gray-400">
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
              <div className="px-6 py-8 text-center text-sm text-gray-500">
                No calls recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Follow-ups */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Follow-ups</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {lead.followUps.length > 0 ? (
              lead.followUps.map((followUp) => {
                const isOverdue = !followUp.done && new Date(followUp.dueAt) < new Date()
                return (
                  <div key={followUp.id} className="px-6 py-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                              followUp.done
                                ? 'bg-green-100 text-green-700'
                                : isOverdue
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-yellow-100 text-yellow-700'
                            }`}
                          >
                            {followUp.done ? 'Done' : isOverdue ? 'Overdue' : 'Pending'}
                          </span>
                          <span className="text-xs font-medium text-gray-500 uppercase">
                            {followUp.type}
                          </span>
                        </div>
                        {followUp.message && (
                          <p className="text-sm text-gray-600">{followUp.message}</p>
                        )}
                        <p className="text-xs text-gray-400 flex items-center gap-1">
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
              <div className="px-6 py-8 text-center text-sm text-gray-500">
                No follow-ups scheduled.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
