import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { generateObjectionScript } from '@/lib/claude'

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = session.user as any
    const { objectionType, leadId } = await request.json()

    if (!objectionType || !leadId) {
      return NextResponse.json(
        { error: 'objectionType and leadId are required' },
        { status: 400 }
      )
    }

    // Fetch lead with project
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

    const projectDetails = lead.project
      ? {
          name: lead.project.name,
          location: lead.project.location,
          rera: lead.project.rera,
          amenities: lead.project.amenities,
        }
      : {
          name: 'General',
          location: 'N/A',
          rera: null,
          amenities: [],
        }

    const scripts = await generateObjectionScript(
      objectionType,
      {
        budget: lead.budget,
        configPref: lead.configPref,
      },
      projectDetails
    )

    return NextResponse.json(scripts)
  } catch (error) {
    console.error('Failed to generate objection script:', error)
    return NextResponse.json(
      { error: 'Failed to generate objection script' },
      { status: 500 }
    )
  }
}
