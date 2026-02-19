import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any
  const { searchParams } = new URL(request.url)
  const done = searchParams.get('done')

  const followUps = await prisma.followUp.findMany({
    where: {
      lead: {
        builderId: user.builderId,
        ...(user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}),
      },
      ...(done !== null ? { done: done === 'true' } : {}),
    },
    include: {
      lead: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { dueAt: 'asc' },
  })

  return NextResponse.json(followUps)
}
