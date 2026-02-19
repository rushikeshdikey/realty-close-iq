import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const agents = await prisma.agent.findMany({
    where: { builderId: user.builderId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      language: true,
      _count: { select: { leads: true, callSessions: true } },
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(agents)
}
