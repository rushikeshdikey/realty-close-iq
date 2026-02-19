import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Users,
  Plus,
  Phone,
  Mail,
  Shield,
  UserCircle,
} from 'lucide-react'
import RoleGuard from '@/components/layout/RoleGuard'
import { formatPhone, getInitials } from '@/lib/utils'

export default async function AgentsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  if (user.role !== 'BUILDER_ADMIN') {
    redirect('/dashboard')
  }

  const agents = await prisma.agent.findMany({
    where: { builderId: user.builderId },
    include: {
      _count: {
        select: {
          leads: true,
          callSessions: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <RoleGuard allowedRoles={['BUILDER_ADMIN']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Agents</h1>
            <p className="text-sm text-gray-500 mt-1">
              {agents.length} agent{agents.length !== 1 ? 's' : ''} in your team
            </p>
          </div>
          <Link
            href="/agents/new"
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Agent
          </Link>
        </div>

        {agents.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No agents yet</h3>
            <p className="text-sm text-gray-500 mb-4">
              Add agents to your team to start assigning leads.
            </p>
            <Link
              href="/agents/new"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Agent
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 text-left">
                    <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Agent
                    </th>
                    <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Contact
                    </th>
                    <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Role
                    </th>
                    <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Leads
                    </th>
                    <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Calls
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {agents.map((agent) => (
                    <tr key={agent.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center">
                            <span className="text-xs font-semibold text-indigo-600">
                              {getInitials(agent.name)}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{agent.name}</p>
                            <p className="text-xs text-gray-500">{agent.language}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <p className="text-sm text-gray-600 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-gray-400" />
                            {agent.email}
                          </p>
                          <p className="text-sm text-gray-600 flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            {formatPhone(agent.phone)}
                          </p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${
                            agent.role === 'BUILDER_ADMIN'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {agent.role === 'BUILDER_ADMIN' ? (
                            <Shield className="w-3 h-3" />
                          ) : (
                            <UserCircle className="w-3 h-3" />
                          )}
                          {agent.role === 'BUILDER_ADMIN' ? 'Admin' : 'Agent'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-900">
                          {agent._count.leads}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-900">
                          {agent._count.callSessions}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  )
}
