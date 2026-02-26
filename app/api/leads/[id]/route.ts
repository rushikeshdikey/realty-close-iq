import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      project: true,
      agent: true,
      callSessions: {
        orderBy: { createdAt: 'desc' },
        include: { agent: { select: { id: true, name: true } } },
      },
      followUps: {
        orderBy: { dueAt: 'asc' },
      },
    },
  })

  if (!lead || lead.builderId !== user.builderId) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  }

  return NextResponse.json(lead)
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const existing = await prisma.lead.findUnique({
    where: { id },
    select: { builderId: true },
  })

  if (!existing || existing.builderId !== user.builderId) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  }

  try {
    const body = await request.json()

    const allowedFields = [
      'name',
      'phone',
      'email',
      'source',
      'budget',
      'configPref',
      'language',
      'notes',
      'status',
      'projectId',
      'agentId',
    ]

    const data: any = {}
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        data[field] = body[field]
      }
    }

    if (data.budget !== undefined) {
      data.budget = data.budget ? parseFloat(data.budget) : null
    }

    const lead = await prisma.lead.update({
      where: { id },
      data,
      include: {
        project: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(lead)
  } catch (error: any) {
    console.error('Error updating lead:', error)
    return NextResponse.json(
      { error: 'Failed to update lead' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const existing = await prisma.lead.findUnique({
    where: { id },
    select: { builderId: true },
  })

  if (!existing || existing.builderId !== user.builderId) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  }

  try {
    await prisma.lead.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting lead:', error)
    return NextResponse.json(
      { error: 'Failed to delete lead' },
      { status: 500 }
    )
  }
}
