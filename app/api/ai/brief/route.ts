import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { generateCallBrief } from '@/lib/claude'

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

    // Fetch lead with builder check
    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        builderId: user.builderId,
      },
      include: {
        project: true,
      },
    })

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    // Fetch last 3 call sessions for this lead
    const previousCalls = await prisma.callSession.findMany({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        outcome: true,
        objectionsHit: true,
        aiSummary: true,
      },
    })

    const brief = await generateCallBrief(
      {
        name: lead.name,
        budget: lead.budget,
        configPref: lead.configPref,
        source: lead.source,
        language: lead.language,
      },
      previousCalls.map((call) => ({
        outcome: call.outcome,
        objectionsHit: call.objectionsHit,
        aiSummary: call.aiSummary,
      }))
    )

    return NextResponse.json(brief)
  } catch (error) {
    console.error('Failed to generate brief:', error)
    return NextResponse.json(
      { error: 'Failed to generate call brief' },
      { status: 500 }
    )
  }
}
