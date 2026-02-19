import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import {
  BarChart3,
  Users,
  Phone,
  TrendingUp,
  Globe,
  Layers,
} from 'lucide-react'
import RoleGuard from '@/components/layout/RoleGuard'
import { getLeadSourceLabel } from '@/lib/utils'

export default async function AnalyticsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  if (user.role !== 'BUILDER_ADMIN') {
    redirect('/dashboard')
  }

  const builderId = user.builderId

  // Leads by source
  const leadsBySource = await prisma.lead.groupBy({
    by: ['source'],
    where: { builderId },
    _count: { id: true },
    orderBy: { _count: { id: 'desc' } },
  })

  // Pipeline funnel (leads by status)
  const pipelineFunnel = await prisma.lead.groupBy({
    by: ['status'],
    where: { builderId },
    _count: { id: true },
  })

  const statusOrder = [
    'NEW',
    'CONTACTED',
    'WARM',
    'HOT',
    'SITE_VISIT',
    'NEGOTIATION',
    'BOOKED',
    'LOST',
  ]
  const sortedPipeline = statusOrder.map((status) => {
    const found = pipelineFunnel.find((p) => p.status === status)
    return { status, count: found?._count.id || 0 }
  })

  // Top agents by call count
  const topAgents = await prisma.agent.findMany({
    where: { builderId },
    include: {
      _count: {
        select: { callSessions: true, leads: true },
      },
    },
    orderBy: {
      callSessions: { _count: 'desc' },
    },
    take: 10,
  })

  // Summary stats
  const [totalLeads, totalCalls, totalBooked] = await Promise.all([
    prisma.lead.count({ where: { builderId } }),
    prisma.callSession.count({ where: { agent: { builderId } } }),
    prisma.lead.count({ where: { builderId, status: 'BOOKED' } }),
  ])

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      NEW: 'bg-blue-500',
      CONTACTED: 'bg-yellow-500',
      WARM: 'bg-orange-500',
      HOT: 'bg-red-500',
      SITE_VISIT: 'bg-purple-500',
      NEGOTIATION: 'bg-indigo-500',
      BOOKED: 'bg-green-500',
      LOST: 'bg-gray-400',
    }
    return colors[status] || 'bg-gray-400'
  }

  const maxPipelineCount = Math.max(...sortedPipeline.map((p) => p.count), 1)

  return (
    <RoleGuard allowedRoles={['BUILDER_ADMIN']}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">Overview of your sales performance</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Leads</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalLeads}</p>
              </div>
              <div className="p-3 bg-blue-500 rounded-lg">
                <Users className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Calls</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalCalls}</p>
              </div>
              <div className="p-3 bg-green-500 rounded-lg">
                <Phone className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Booked</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalBooked}</p>
                {totalLeads > 0 && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {((totalBooked / totalLeads) * 100).toFixed(1)}% conversion
                  </p>
                )}
              </div>
              <div className="p-3 bg-indigo-500 rounded-lg">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Leads by Source */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-gray-900">Leads by Source</h2>
            </div>
            {leadsBySource.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No leads data yet.</p>
            ) : (
              <div className="space-y-3">
                {leadsBySource.map((item) => {
                  const maxCount = Math.max(...leadsBySource.map((s) => s._count.id), 1)
                  return (
                    <div key={item.source}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-700">
                          {getLeadSourceLabel(item.source)}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {item._count.id}
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                          className="bg-indigo-500 h-2 rounded-full transition-all"
                          style={{
                            width: `${(item._count.id / maxCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Pipeline Funnel */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-gray-900">Pipeline Funnel</h2>
            </div>
            <div className="space-y-3">
              {sortedPipeline.map((item) => (
                <div key={item.status}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${getStatusColor(item.status)}`} />
                      <span className="text-sm text-gray-700">
                        {item.status.replace('_', ' ')}
                      </span>
                    </div>
                    <span className="text-sm font-medium text-gray-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className={`${getStatusColor(item.status)} h-2 rounded-full transition-all`}
                      style={{
                        width: `${(item.count / maxPipelineCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Agents */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-gray-900">Top Agents by Calls</h2>
          </div>
          {topAgents.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-gray-500">
              No agent data available.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 text-left">
                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Rank
                    </th>
                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Agent
                    </th>
                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Calls
                    </th>
                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Leads
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {topAgents.map((agent, i) => (
                    <tr key={agent.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                            i === 0
                              ? 'bg-yellow-100 text-yellow-800'
                              : i === 1
                                ? 'bg-gray-100 text-gray-600'
                                : i === 2
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-gray-50 text-gray-500'
                          }`}
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <p className="text-sm font-medium text-gray-900">{agent.name}</p>
                        <p className="text-xs text-gray-500">{agent.email}</p>
                      </td>
                      <td className="px-6 py-3.5 text-sm font-medium text-gray-900">
                        {agent._count.callSessions}
                      </td>
                      <td className="px-6 py-3.5 text-sm font-medium text-gray-900">
                        {agent._count.leads}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </RoleGuard>
  )
}
