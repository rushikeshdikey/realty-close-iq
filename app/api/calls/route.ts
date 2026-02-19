import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = session.user as any
    const { leadId } = await request.json()

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 })
    }

    // Verify the lead belongs to this builder and optionally to this agent
    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        builderId: user.builderId,
        ...(user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}),
      },
    })

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const callSession = await prisma.callSession.create({
      data: {
        leadId,
        agentId: user.id,
      },
    })

    // Update lead status to CONTACTED if it's NEW
    if (lead.status === 'NEW') {
      await prisma.lead.update({
        where: { id: leadId },
        data: { status: 'CONTACTED' },
      })
    }

    return NextResponse.json(callSession, { status: 201 })
  } catch (error) {
    console.error('Failed to create call session:', error)
    return NextResponse.json(
      { error: 'Failed to create call session' },
      { status: 500 }
    )
  }
}
