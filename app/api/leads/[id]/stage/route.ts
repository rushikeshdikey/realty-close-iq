import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

const VALID_STATUSES = [
  'NEW',
  'CONTACTED',
  'WARM',
  'HOT',
  'SITE_VISIT',
  'NEGOTIATION',
  'BOOKED',
  'LOST',
]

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
    const { status } = body

    if (!status || !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      )
    }

    const lead = await prisma.lead.update({
      where: { id },
      data: { status },
      include: {
        project: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(lead)
  } catch (error: any) {
    console.error('Error updating lead stage:', error)
    return NextResponse.json(
      { error: 'Failed to update lead stage' },
      { status: 500 }
    )
  }
}
