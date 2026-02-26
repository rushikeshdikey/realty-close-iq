import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any
  const now = new Date()
  const past24h = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000)

  const agentFilter = user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}

  const [recentCalls, dueFollowUps, newLeads] = await Promise.all([
    prisma.callSession.findMany({
      where: {
        createdAt: { gte: past24h },
        lead: { builderId: user.builderId },
        ...agentFilter,
      },
      select: {
        id: true,
        createdAt: true,
        outcome: true,
        lead: { select: { id: true, name: true } },
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.followUp.findMany({
      where: {
        done: false,
        dueAt: { lte: next24h },
        lead: {
          builderId: user.builderId,
          ...(user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}),
        },
      },
      select: {
        id: true,
        dueAt: true,
        type: true,
        lead: { select: { id: true, name: true } },
      },
      take: 5,
      orderBy: { dueAt: 'asc' },
    }),
    prisma.lead.findMany({
      where: {
        builderId: user.builderId,
        createdAt: { gte: past24h },
        ...(user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}),
      },
      select: { id: true, name: true, phone: true, createdAt: true },
      take: 5,
      orderBy: { createdAt: 'desc' },
    }),
  ])

  return NextResponse.json({ recentCalls, dueFollowUps, newLeads })
}
