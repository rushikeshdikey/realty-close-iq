import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any
  const isAdmin = user.role === 'BUILDER_ADMIN'

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')
  const source = searchParams.get('source')
  const projectId = searchParams.get('projectId')
  const search = searchParams.get('search')

  const where: any = {
    builderId: user.builderId,
    ...(isAdmin ? {} : { agentId: user.id }),
  }

  if (status) where.status = status
  if (source) where.source = source
  if (projectId) where.projectId = projectId
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
      { email: { contains: search, mode: 'insensitive' } },
    ]
  }

  const leads = await prisma.lead.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      project: { select: { id: true, name: true } },
      agent: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(leads)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  try {
    const body = await request.json()

    const { name, phone, email, source, budget, configPref, language, notes, projectId, agentId } =
      body

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Name and phone are required' },
        { status: 400 }
      )
    }

    const lead = await prisma.lead.create({
      data: {
        name,
        phone,
        email: email || null,
        source: source || 'OTHER',
        budget: budget ? parseFloat(budget) : null,
        configPref: configPref || null,
        language: language || 'hi-IN',
        notes: notes || null,
        builderId: user.builderId,
        projectId: projectId || null,
        agentId: agentId || user.id,
      },
      include: {
        project: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(lead, { status: 201 })
  } catch (error: any) {
    console.error('Error creating lead:', error)
    return NextResponse.json(
      { error: 'Failed to create lead' },
      { status: 500 }
    )
  }
}
