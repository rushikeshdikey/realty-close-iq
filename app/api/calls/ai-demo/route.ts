import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { generateLeadPersona } from '@/lib/ai-agent'
import type { ProjectContext } from '@/types/ai-demo'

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

    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        builderId: user.builderId,
      },
      include: {
        project: {
          include: { units: true },
        },
      },
    })

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const builder = await prisma.builder.findUnique({
      where: { id: user.builderId },
    })

    // Generate lead persona
    const leadPersona = generateLeadPersona(lead, lead.project)

    // Build project context
    const units = lead.project?.units || []
    const configs = Array.from(new Set(units.map((u) => u.config)))
    const prices = units.filter((u) => u.status === 'AVAILABLE')
    const minPrice = prices.length > 0 ? Math.min(...prices.map((u) => u.priceMin)) : 0
    const maxPrice = prices.length > 0 ? Math.max(...prices.map((u) => u.priceMax)) : 0

    const formatPrice = (p: number) =>
      p >= 10000000 ? `₹${(p / 10000000).toFixed(1)} Cr` : `₹${(p / 100000).toFixed(0)} L`

    const projectContext: ProjectContext = {
      builderName: builder?.name || 'Builder',
      projectName: lead.project?.name || 'Project',
      location: lead.project?.location || 'Pune',
      rera: lead.project?.rera || null,
      amenities: lead.project?.amenities || [],
      priceRange: minPrice > 0 ? `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}` : '₹70L - ₹1.4Cr',
      configs: configs.length > 0 ? configs : ['2BHK', '3BHK'],
    }

    // Create call session
    const callSession = await prisma.callSession.create({
      data: {
        leadId,
        agentId: user.id,
      },
    })

    // Update lead status if NEW
    if (lead.status === 'NEW') {
      await prisma.lead.update({
        where: { id: leadId },
        data: { status: 'CONTACTED' },
      })
    }

    return NextResponse.json({
      sessionId: callSession.id,
      leadPersona,
      projectContext,
    })
  } catch (error) {
    console.error('Failed to init AI demo:', error)
    return NextResponse.json(
      { error: 'Failed to initialize AI demo' },
      { status: 500 }
    )
  }
}
