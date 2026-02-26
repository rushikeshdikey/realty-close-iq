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
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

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
        <Button asChild>
          <Link href="/scripts/new" className="gap-2">
            <Plus className="w-4 h-4" />
            Add Script
          </Link>
        </Button>
      </div>

      {scripts.length === 0 ? (
        <Card className="p-12 text-center">
          <CardContent className="p-0">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No scripts yet</h3>
            <p className="text-sm text-gray-500 mb-4">
              Create scripts to help agents handle calls effectively.
            </p>
            <Button asChild>
              <Link href="/scripts/new" className="gap-2">
                <Plus className="w-4 h-4" />
                Add Script
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedScripts).map(([type, typeScripts]) => {
            const badge = getScriptTypeBadge(type)
            const BadgeIcon = badge.icon

            return (
              <div key={type}>
                <div className="flex items-center gap-2 mb-4">
                  <Badge variant="secondary" className={badge.color}>
                    <BadgeIcon className="w-3.5 h-3.5 mr-1.5" />
                    {type}
                  </Badge>
                  <span className="text-xs text-gray-400">
                    {typeScripts.length} script{typeScripts.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {typeScripts.map((script) => (
                    <Card
                      key={script.id}
                      className="hover:shadow-md hover:border-indigo-200 transition-all"
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="text-sm font-semibold text-gray-900 line-clamp-1">
                            {script.title}
                          </h3>
                          <Badge variant="secondary" className={`shrink-0 ml-2 ${badge.color}`}>
                            {type}
                          </Badge>
                        </div>

                        {script.trigger && (
                          <div className="mb-3">
                            <p className="text-xs text-gray-500 mb-1">Trigger Keywords</p>
                            <div className="flex flex-wrap gap-1">
                              {script.trigger.split(',').map((kw, i) => (
                                <Badge key={i} variant="outline" className="gap-1 text-xs font-normal">
                                  <Hash className="w-2.5 h-2.5" />
                                  {kw.trim()}
                                </Badge>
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
                      </CardContent>
                    </Card>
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
