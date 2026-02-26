import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = session.user as any

    const callSession = await prisma.callSession.findFirst({
      where: {
        id: sessionId,
        ...(user.role !== 'BUILDER_ADMIN' ? { agentId: user.id } : {}),
      },
      include: {
        lead: {
          include: {
            project: true,
          },
        },
        agent: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 })
    }

    return NextResponse.json(callSession)
  } catch (error) {
    console.error('Failed to fetch call session:', error)
    return NextResponse.json(
      { error: 'Failed to fetch call session' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = session.user as any
    const body = await request.json()
    const { durationSeconds, outcome, agentNotes, transcript, objectionsHit, scriptsUsed } = body

    // Verify the session belongs to this agent
    const existingSession = await prisma.callSession.findFirst({
      where: {
        id: sessionId,
        agentId: user.id,
      },
    })

    if (!existingSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 })
    }

    const updatedSession = await prisma.callSession.update({
      where: { id: sessionId },
      data: {
        ...(durationSeconds !== undefined && { durationSeconds }),
        ...(outcome && { outcome }),
        ...(agentNotes !== undefined && { agentNotes }),
        ...(transcript !== undefined && { transcript }),
        ...(objectionsHit && { objectionsHit }),
        ...(scriptsUsed && { scriptsUsed }),
      },
    })

    return NextResponse.json(updatedSession)
  } catch (error) {
    console.error('Failed to update call session:', error)
    return NextResponse.json(
      { error: 'Failed to update call session' },
      { status: 500 }
    )
  }
}
