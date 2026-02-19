import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { generateCallSummary } from '@/lib/claude'

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { sessionId } = await request.json()

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    }

    const callSession = await prisma.callSession.findFirst({
      where: { id: sessionId, agentId: (session.user as any).id },
    })

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 })
    }

    if (!callSession.transcript) {
      return NextResponse.json({ error: 'No transcript available' }, { status: 400 })
    }

    const summary = await generateCallSummary(
      callSession.transcript,
      callSession.outcome,
      callSession.agentNotes || ''
    )

    // Update the call session with the AI summary
    await prisma.callSession.update({
      where: { id: sessionId },
      data: { aiSummary: summary.summary },
    })

    return NextResponse.json(summary)
  } catch (error) {
    console.error('Failed to generate summary:', error)
    return NextResponse.json(
      { error: 'Failed to generate call summary' },
      { status: 500 }
    )
  }
}
