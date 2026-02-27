import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import {
  Users,
  Phone,
  CalendarCheck,
  TrendingUp,
  MapPin,
  Target,
  Zap,
  Globe,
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

  const now = new Date()
  const todayStart = new Date(now.setHours(0, 0, 0, 0))
  const weekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  const [
    totalLeads, hotLeads, todayCalls, recentLeads, pendingFollowUps,
    upcomingSiteVisits, highScoreLeads, portalLeadsToday,
  ] = await Promise.all([
    prisma.lead.count({ where: whereClause }),
    prisma.lead.count({ where: { ...whereClause, status: { in: ['HOT', 'SITE_VISIT', 'NEGOTIATION'] } } }),
    prisma.callSession.count({
      where: {
        ...(isAdmin ? {} : { agentId: user.id }),
        createdAt: { gte: todayStart },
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
    // Upcoming site visits this week
    prisma.siteVisit.findMany({
      where: {
        lead: whereClause,
        scheduledAt: { gte: new Date(), lte: weekFromNow },
        status: { in: ['SCHEDULED', 'CONFIRMED'] },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
      include: { lead: true, project: true },
    }),
    // High-score leads (top 5 by leadScore)
    prisma.lead.findMany({
      where: { ...whereClause, leadScore: { not: null }, status: { notIn: ['BOOKED', 'LOST'] } },
      orderBy: { leadScore: 'desc' },
      take: 5,
      include: { project: true },
    }),
    // Portal leads received today
    prisma.lead.count({
      where: {
        ...whereClause,
        portalSource: { not: null },
        createdAt: { gte: todayStart },
      },
    }),
  ])

  const stats = [
    { label: 'Total Leads', value: totalLeads, icon: Users, color: 'bg-blue-500' },
    { label: 'Hot Leads', value: hotLeads, icon: TrendingUp, color: 'bg-red-500' },
    { label: "Today's Calls", value: todayCalls, icon: Phone, color: 'bg-green-500' },
    { label: 'Pending Follow-ups', value: pendingFollowUps, icon: CalendarCheck, color: 'bg-orange-500' },
    { label: 'Site Visits (Week)', value: upcomingSiteVisits.length, icon: MapPin, color: 'bg-purple-500' },
    { label: 'Portal Leads Today', value: portalLeadsToday, icon: Globe, color: 'bg-cyan-500' },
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">{lead.name}</p>
                      {lead.leadScore !== null && (
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                          lead.leadScore >= 70 ? 'bg-green-100 text-green-700' :
                          lead.leadScore >= 40 ? 'bg-yellow-100 text-yellow-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {lead.leadScore}
                        </span>
                      )}
                    </div>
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

        {/* Upcoming Site Visits */}
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Upcoming Site Visits
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {upcomingSiteVisits.map((visit) => (
                <Link
                  key={visit.id}
                  href={`/leads/${visit.leadId}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-muted/50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{visit.lead.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {visit.project.name} · {visit.scheduledAt.toLocaleDateString('en-IN', {
                        weekday: 'short', day: 'numeric', month: 'short',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <Badge className={
                    visit.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                  }>
                    {visit.status}
                  </Badge>
                </Link>
              ))}
              {upcomingSiteVisits.length === 0 && (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No site visits scheduled this week.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Top Scored Leads */}
        <Card className="lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Target className="w-5 h-5" />
              Priority Leads (by AI Score)
            </CardTitle>
            <CardAction>
              <Button variant="link" asChild>
                <Link href="/leads?sort=score">View all</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {highScoreLeads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                      (lead.leadScore ?? 0) >= 80 ? 'bg-green-100 text-green-700' :
                      (lead.leadScore ?? 0) >= 60 ? 'bg-yellow-100 text-yellow-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                      {lead.leadScore}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{lead.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {lead.project?.name || 'No project'}
                        {lead.budget ? ` · ${formatCurrency(lead.budget)}` : ''}
                        {' · '}{lead.phone}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className={getLeadStatusColor(lead.status)}>
                    {lead.status.replace('_', ' ')}
                  </Badge>
                </Link>
              ))}
              {highScoreLeads.length === 0 && (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No scored leads yet. Lead scoring happens automatically after calls.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
