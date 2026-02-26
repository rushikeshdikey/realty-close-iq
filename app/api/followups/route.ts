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

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any
  const body = await request.json()

  const { leadId, dueAt, type, message } = body

  if (!leadId || !dueAt || !type) {
    return NextResponse.json(
      { error: 'leadId, dueAt, and type are required' },
      { status: 400 }
    )
  }

  // Verify the lead belongs to this builder
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, builderId: user.builderId },
  })

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  }

  const followUp = await prisma.followUp.create({
    data: {
      leadId,
      dueAt: new Date(dueAt),
      type,
      message: message || null,
    },
  })

  return NextResponse.json(followUp, { status: 201 })
}
