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
import { Card, CardContent, CardHeader, CardTitle, CardAction } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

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
          <Card key={stat.label}>
            <CardContent className="pt-1">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Leads */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-lg font-semibold">Recent Leads</CardTitle>
          <CardAction>
            <Button variant="link" asChild>
              <Link href="/leads">View all</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {recentLeads.map((lead) => (
              <Link
                key={lead.id}
                href={`/leads/${lead.id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-muted/50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{lead.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {lead.project?.name || 'No project'} · {lead.configPref || 'N/A'}
                    {lead.budget ? ` · ${formatCurrency(lead.budget)}` : ''}
                  </p>
                </div>
                <Badge variant="secondary" className={getLeadStatusColor(lead.status)}>
                  {lead.status.replace('_', ' ')}
                </Badge>
              </Link>
            ))}
            {recentLeads.length === 0 && (
              <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                No leads yet. Start by adding your first lead.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
