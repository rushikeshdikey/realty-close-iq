import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  FileText,
  Plus,
  Hash,
  Zap,
  MessageSquare,
  Target,
  Shield,
  PhoneForwarded,
  Search,
} from 'lucide-react'

function getScriptTypeBadge(type: string): { color: string; icon: React.ElementType } {
  const badges: Record<string, { color: string; icon: React.ElementType }> = {
    OPENER: { color: 'bg-blue-100 text-blue-800', icon: PhoneForwarded },
    DISCOVERY: { color: 'bg-purple-100 text-purple-800', icon: Search },
    PITCH: { color: 'bg-indigo-100 text-indigo-800', icon: Target },
    OBJECTION: { color: 'bg-amber-100 text-amber-800', icon: Shield },
    CLOSE: { color: 'bg-green-100 text-green-800', icon: Zap },
    FOLLOWUP: { color: 'bg-cyan-100 text-cyan-800', icon: MessageSquare },
  }
  return badges[type] || { color: 'bg-gray-100 text-gray-800', icon: FileText }
}

const SCRIPT_TYPE_ORDER = ['OPENER', 'DISCOVERY', 'PITCH', 'OBJECTION', 'CLOSE', 'FOLLOWUP']

export default async function ScriptsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const scripts = await prisma.script.findMany({
    where: {
      OR: [
        { isGlobal: true },
        { project: { builderId: user.builderId } },
      ],
    },
    include: {
      project: { select: { name: true } },
    },
    orderBy: { useCount: 'desc' },
  })

  // Group scripts by type
  const groupedScripts = SCRIPT_TYPE_ORDER.reduce(
    (acc, type) => {
      const typeScripts = scripts.filter((s) => s.type === type)
      if (typeScripts.length > 0) {
        acc[type] = typeScripts
      }
      return acc
    },
    {} as Record<string, typeof scripts>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Scripts</h1>
          <p className="text-sm text-gray-500 mt-1">
            {scripts.length} script{scripts.length !== 1 ? 's' : ''} across{' '}
            {Object.keys(groupedScripts).length} categories
          </p>
        </div>
        <Link
          href="/scripts/new"
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Script
        </Link>
      </div>

      {scripts.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">No scripts yet</h3>
          <p className="text-sm text-gray-500 mb-4">
            Create scripts to help agents handle calls effectively.
          </p>
          <Link
            href="/scripts/new"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Script
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedScripts).map(([type, typeScripts]) => {
            const badge = getScriptTypeBadge(type)
            const BadgeIcon = badge.icon

            return (
              <div key={type}>
                <div className="flex items-center gap-2 mb-4">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full ${badge.color}`}
                  >
                    <BadgeIcon className="w-3.5 h-3.5" />
                    {type}
                  </span>
                  <span className="text-xs text-gray-400">
                    {typeScripts.length} script{typeScripts.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {typeScripts.map((script) => (
                    <div
                      key={script.id}
                      className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-indigo-200 transition-all"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-sm font-semibold text-gray-900 line-clamp-1">
                          {script.title}
                        </h3>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ml-2 ${badge.color}`}
                        >
                          {type}
                        </span>
                      </div>

                      {script.trigger && (
                        <div className="mb-3">
                          <p className="text-xs text-gray-500 mb-1">Trigger Keywords</p>
                          <div className="flex flex-wrap gap-1">
                            {script.trigger.split(',').map((kw, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-600 rounded px-1.5 py-0.5"
                              >
                                <Hash className="w-2.5 h-2.5" />
                                {kw.trim()}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                        <span className="text-xs text-gray-500">
                          {script.project?.name || 'Global'}
                        </span>
                        <span className="text-xs text-gray-500">
                          Used {script.useCount} time{script.useCount !== 1 ? 's' : ''}
                        </span>
                      </div>

                      {script.rating !== null && (
                        <div className="mt-2 flex items-center gap-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={`text-xs ${
                                i < Math.round(script.rating || 0)
                                  ? 'text-yellow-400'
                                  : 'text-gray-200'
                              }`}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
