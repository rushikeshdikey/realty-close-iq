import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getLeadSourceLabel, cn } from '@/lib/utils'
import { Plus, Search } from 'lucide-react'
import { LeadsTableClient } from './leads-table-client'
import { BulkUploadButton } from '@/components/leads/BulkUploadButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'

interface SearchParams {
  status?: string
  source?: string
  projectId?: string
  search?: string
}

export default async function LeadsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<SearchParams>
}) {
  const searchParams = await searchParamsPromise
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any
  const isAdmin = user.role === 'BUILDER_ADMIN'

  const where: any = {
    builderId: user.builderId,
    ...(isAdmin ? {} : { agentId: user.id }),
  }

  if (searchParams.status) {
    where.status = searchParams.status
  }
  if (searchParams.source) {
    where.source = searchParams.source
  }
  if (searchParams.projectId) {
    where.projectId = searchParams.projectId
  }
  if (searchParams.search) {
    where.OR = [
      { name: { contains: searchParams.search, mode: 'insensitive' } },
      { phone: { contains: searchParams.search } },
      { email: { contains: searchParams.search, mode: 'insensitive' } },
    ]
  }

  const [leads, projects] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: { project: true, agent: true },
    }),
    prisma.project.findMany({
      where: { builderId: user.builderId },
      select: { id: true, name: true },
    }),
  ])

  const statuses = ['NEW', 'CONTACTED', 'WARM', 'HOT', 'SITE_VISIT', 'NEGOTIATION', 'BOOKED', 'LOST']
  const sources = ['MAGICBRICKS', 'NINETYNINE', 'HOUSING', 'WALKIN', 'REFERRAL', 'META', 'OTHER']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Leads</h1>
          <p className="text-sm text-muted-foreground mt-1">{leads.length} total leads</p>
        </div>
        <div className="flex items-center gap-2">
          <BulkUploadButton />
          <Button asChild>
            <Link href="/leads/new">
              <Plus className="w-4 h-4" />
              Add Lead
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <form method="GET" className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                name="search"
                placeholder="Search by name, phone, or email..."
                defaultValue={searchParams.search || ''}
                className="pl-10"
              />
            </div>
            <select
              name="status"
              defaultValue={searchParams.status || ''}
              className={cn(
                "h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors",
                "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none",
                "text-foreground"
              )}
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
            <select
              name="source"
              defaultValue={searchParams.source || ''}
              className={cn(
                "h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors",
                "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none",
                "text-foreground"
              )}
            >
              <option value="">All Sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {getLeadSourceLabel(s)}
                </option>
              ))}
            </select>
            <select
              name="projectId"
              defaultValue={searchParams.projectId || ''}
              className={cn(
                "h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors",
                "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none",
                "text-foreground"
              )}
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/leads">Clear</Link>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Table */}
      <LeadsTableClient leads={leads} />
    </div>
  )
}
