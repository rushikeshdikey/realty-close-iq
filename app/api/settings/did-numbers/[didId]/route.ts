import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

interface AuthUser {
  role?: string
  builderId?: string
}

function ensureBuilderAdmin(user: AuthUser | null | undefined) {
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!user.builderId || user.role !== 'BUILDER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return null
}

async function findDidForBuilder(didId: string, builderId: string) {
  const existingDid = await prisma.dIDNumber.findUnique({
    where: { id: didId },
    select: { id: true, builderId: true },
  })

  if (!existingDid || existingDid.builderId !== builderId) {
    return null
  }

  return existingDid
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ didId: string }> }
) {
  const { didId } = await params
  const session = await auth()
  const user = session?.user as AuthUser | undefined

  const guard = ensureBuilderAdmin(user)
  if (guard) return guard
  const builderId = user!.builderId as string

  const existingDid = await findDidForBuilder(didId, builderId)
  if (!existingDid) {
    return NextResponse.json({ error: 'DID number not found' }, { status: 404 })
  }

  try {
    const body = await request.json()
    const data: { assignedAgentId?: string | null; isActive?: boolean } = {}

    if (Object.prototype.hasOwnProperty.call(body, 'assignedAgentId')) {
      const assignedAgentId = body.assignedAgentId

      if (assignedAgentId === null || assignedAgentId === '') {
        data.assignedAgentId = null
      } else if (typeof assignedAgentId === 'string') {
        const agent = await prisma.agent.findFirst({
          where: { id: assignedAgentId, builderId },
          select: { id: true },
        })
        if (!agent) {
          return NextResponse.json({ error: 'Agent not found' }, { status: 400 })
        }
        data.assignedAgentId = assignedAgentId
      } else {
        return NextResponse.json({ error: 'Invalid assignedAgentId' }, { status: 400 })
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'isActive')) {
      if (typeof body.isActive !== 'boolean') {
        return NextResponse.json({ error: 'isActive must be a boolean' }, { status: 400 })
      }
      data.isActive = body.isActive
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update. Use assignedAgentId and/or isActive.' },
        { status: 400 }
      )
    }

    const updatedDid = await prisma.dIDNumber.update({
      where: { id: didId },
      data,
      include: {
        assignedAgent: {
          select: { id: true, name: true, email: true },
        },
      },
    })

    return NextResponse.json(updatedDid)
  } catch (error) {
    console.error('Error updating DID number:', error)
    return NextResponse.json(
      { error: 'Failed to update DID number' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ didId: string }> }
) {
  const { didId } = await params
  const session = await auth()
  const user = session?.user as AuthUser | undefined

  const guard = ensureBuilderAdmin(user)
  if (guard) return guard
  const builderId = user!.builderId as string

  const existingDid = await findDidForBuilder(didId, builderId)
  if (!existingDid) {
    return NextResponse.json({ error: 'DID number not found' }, { status: 404 })
  }

  try {
    await prisma.dIDNumber.delete({
      where: { id: didId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting DID number:', error)
    return NextResponse.json(
      { error: 'Failed to delete DID number' },
      { status: 500 }
    )
  }
}
