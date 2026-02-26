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
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table'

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
            <h1 className="text-2xl font-bold text-foreground">Agents</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {agents.length} agent{agents.length !== 1 ? 's' : ''} in your team
            </p>
          </div>
          <Button asChild>
            <Link href="/agents/new">
              <Plus className="w-4 h-4" />
              Add Agent
            </Link>
          </Button>
        </div>

        {agents.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-1">No agents yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add agents to your team to start assigning leads.
              </p>
              <Button asChild>
                <Link href="/agents/new">
                  <Plus className="w-4 h-4" />
                  Add Agent
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Leads</TableHead>
                    <TableHead>Calls</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agents.map((agent) => (
                    <TableRow key={agent.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center">
                            <span className="text-xs font-semibold text-indigo-600">
                              {getInitials(agent.name)}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{agent.name}</p>
                            <p className="text-xs text-muted-foreground">{agent.language}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5" />
                            {agent.email}
                          </p>
                          <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5" />
                            {formatPhone(agent.phone)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={agent.role === 'BUILDER_ADMIN' ? 'default' : 'secondary'}>
                          {agent.role === 'BUILDER_ADMIN' ? (
                            <Shield className="w-3 h-3 mr-1" />
                          ) : (
                            <UserCircle className="w-3 h-3 mr-1" />
                          )}
                          {agent.role === 'BUILDER_ADMIN' ? 'Admin' : 'Agent'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium text-foreground">
                          {agent._count.leads}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium text-foreground">
                          {agent._count.callSessions}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}
      </div>
    </RoleGuard>
  )
}
