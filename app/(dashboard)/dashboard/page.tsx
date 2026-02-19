import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import {
  Users,
  Phone,
  CalendarCheck,
  TrendingUp,
} from 'lucide-react'
import { formatCurrency, getLeadStatusColor } from '@/lib/utils'
import Link from 'next/link'

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any
  const isAdmin = user.role === 'BUILDER_ADMIN'

  const whereClause = isAdmin
    ? { builderId: user.builderId }
    : { agentId: user.id }

  const [totalLeads, hotLeads, todayCalls, recentLeads, pendingFollowUps] = await Promise.all([
    prisma.lead.count({ where: whereClause }),
    prisma.lead.count({ where: { ...whereClause, status: { in: ['HOT', 'SITE_VISIT', 'NEGOTIATION'] } } }),
    prisma.callSession.count({
      where: {
        ...(isAdmin ? {} : { agentId: user.id }),
        createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      },
    }),
    prisma.lead.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      take: 5,
      include: { project: true, agent: true },
    }),
    prisma.followUp.count({
      where: {
        lead: whereClause,
        done: false,
        dueAt: { lte: new Date() },
      },
    }),
  ])

  const stats = [
    { label: 'Total Leads', value: totalLeads, icon: Users, color: 'bg-blue-500' },
    { label: 'Hot Leads', value: hotLeads, icon: TrendingUp, color: 'bg-red-500' },
    { label: "Today's Calls", value: todayCalls, icon: Phone, color: 'bg-green-500' },
    { label: 'Pending Follow-ups', value: pendingFollowUps, icon: CalendarCheck, color: 'bg-orange-500' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {isAdmin ? 'Builder Dashboard' : 'My Dashboard'}
        </h1>
        <p className="text-sm text-gray-500 mt-1">Welcome back, {user.name}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.label}</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Leads */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Recent Leads</h2>
          <Link href="/leads" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
            View all
          </Link>
        </div>
        <div className="divide-y divide-gray-100">
          {recentLeads.map((lead) => (
            <Link
              key={lead.id}
              href={`/leads/${lead.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{lead.name}</p>
                <p className="text-xs text-gray-500">
                  {lead.project?.name || 'No project'} · {lead.configPref || 'N/A'}
                  {lead.budget ? ` · ${formatCurrency(lead.budget)}` : ''}
                </p>
              </div>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${getLeadStatusColor(lead.status)}`}>
                {lead.status.replace('_', ' ')}
              </span>
            </Link>
          ))}
          {recentLeads.length === 0 && (
            <div className="px-6 py-8 text-center text-sm text-gray-500">
              No leads yet. Start by adding your first lead.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
