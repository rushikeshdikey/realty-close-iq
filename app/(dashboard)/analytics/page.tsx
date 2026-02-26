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
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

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
          <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-1">Overview of your sales performance</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Leads</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{totalLeads}</p>
                </div>
                <div className="p-3 bg-blue-500 rounded-lg">
                  <Users className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Calls</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{totalCalls}</p>
                </div>
                <div className="p-3 bg-green-500 rounded-lg">
                  <Phone className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Booked</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{totalBooked}</p>
                  {totalLeads > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {((totalBooked / totalLeads) * 100).toFixed(1)}% conversion
                    </p>
                  )}
                </div>
                <div className="p-3 bg-indigo-500 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Leads by Source */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-foreground">Leads by Source</h2>
              </div>
            </CardHeader>
            <CardContent>
              {leadsBySource.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No leads data yet.</p>
              ) : (
                <div className="space-y-3">
                  {leadsBySource.map((item) => {
                    const maxCount = Math.max(...leadsBySource.map((s) => s._count.id), 1)
                    return (
                      <div key={item.source}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-foreground">
                            {getLeadSourceLabel(item.source)}
                          </span>
                          <span className="text-sm font-medium text-foreground">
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
            </CardContent>
          </Card>

          {/* Pipeline Funnel */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-foreground">Pipeline Funnel</h2>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sortedPipeline.map((item) => (
                  <div key={item.status}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${getStatusColor(item.status)}`} />
                        <span className="text-sm text-foreground">
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-foreground">{item.count}</span>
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
            </CardContent>
          </Card>
        </div>

        {/* Top Agents */}
        <Card>
          <CardHeader className="border-b">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-foreground">Top Agents by Calls</h2>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {topAgents.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                No agent data available.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rank</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Calls</TableHead>
                      <TableHead>Leads</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topAgents.map((agent, i) => (
                      <TableRow key={agent.id}>
                        <TableCell>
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
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-foreground">{agent.name}</p>
                          <p className="text-xs text-muted-foreground">{agent.email}</p>
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">
                          {agent._count.callSessions}
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">
                          {agent._count.leads}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </RoleGuard>
  )
}
