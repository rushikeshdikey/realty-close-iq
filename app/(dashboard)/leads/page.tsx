import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatCurrency, getLeadStatusColor, getLeadSourceLabel } from '@/lib/utils'
import { Plus, Search } from 'lucide-react'

interface SearchParams {
  status?: string
  source?: string
  projectId?: string
  search?: string
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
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
          <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
          <p className="text-sm text-gray-500 mt-1">{leads.length} total leads</p>
        </div>
        <Link
          href="/leads/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Lead
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <form method="GET" className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              name="search"
              placeholder="Search by name, phone, or email..."
              defaultValue={searchParams.search || ''}
              className="w-full rounded-lg border border-gray-200 py-2 pl-10 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </div>
          <select
            name="status"
            defaultValue={searchParams.status || ''}
            className="rounded-lg border border-gray-200 py-2 px-3 text-sm text-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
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
            className="rounded-lg border border-gray-200 py-2 px-3 text-sm text-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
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
            className="rounded-lg border border-gray-200 py-2 px-3 text-sm text-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors"
          >
            Filter
          </button>
          <Link
            href="/leads"
            className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Clear
          </Link>
        </form>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="text-left font-medium text-gray-500 px-6 py-3">Name</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Phone</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Budget</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Status</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Project</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Agent</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Last Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-gray-50 transition-colors cursor-pointer relative">
                  <td className="px-6 py-4">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium text-gray-900 hover:text-indigo-600 transition-colors after:absolute after:inset-0"
                    >
                      {lead.name}
                    </Link>
                    {lead.email && (
                      <p className="text-xs text-gray-400 mt-0.5">{lead.email}</p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-600">{lead.phone}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.budget ? formatCurrency(lead.budget) : '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex text-xs font-medium px-2.5 py-1 rounded-full ${getLeadStatusColor(lead.status)}`}
                    >
                      {lead.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.project?.name || '-'}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.agent?.name || 'Unassigned'}
                  </td>
                  <td className="px-6 py-4 text-gray-400 text-xs">
                    {lead.updatedAt.toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {leads.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-gray-500">No leads found.</p>
              <Link
                href="/leads/new"
                className="inline-flex items-center gap-1 mt-2 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Add your first lead
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
