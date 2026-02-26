import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const E164_REGEX = /^\+[1-9]\d{7,14}$/

interface AuthUser {
  role?: string
  builderId?: string
}

function normalizePhoneNumber(input: string): string {
  const compact = input.trim().replace(/[\s()-]/g, '')
  if (!compact) return ''
  if (compact.startsWith('00')) {
    return `+${compact.slice(2)}`
  }
  return compact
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

export async function GET() {
  const session = await auth()
  const user = session?.user as AuthUser | undefined

  const guard = ensureBuilderAdmin(user)
  if (guard) return guard
  const builderId = user!.builderId as string

  const didNumbers = await prisma.dIDNumber.findMany({
    where: { builderId },
    orderBy: { createdAt: 'desc' },
    include: {
      assignedAgent: {
        select: { id: true, name: true, email: true },
      },
    },
  })

  return NextResponse.json(didNumbers)
}

export async function POST(request: Request) {
  const session = await auth()
  const user = session?.user as AuthUser | undefined

  const guard = ensureBuilderAdmin(user)
  if (guard) return guard
  const builderId = user!.builderId as string

  try {
    const body = await request.json()
    const normalizedPhoneNumber = normalizePhoneNumber(body?.phoneNumber || '')
    const provider = typeof body?.provider === 'string' && body.provider.trim()
      ? body.provider.trim().toLowerCase()
      : 'telnyx'

    if (!E164_REGEX.test(normalizedPhoneNumber)) {
      return NextResponse.json(
        { error: 'Phone number must be in E.164 format (example: +14155550123)' },
        { status: 400 }
      )
    }

    const didNumber = await prisma.dIDNumber.create({
      data: {
        phoneNumber: normalizedPhoneNumber,
        provider,
        builderId,
        isActive: true,
      },
      include: {
        assignedAgent: {
          select: { id: true, name: true, email: true },
        },
      },
    })

    return NextResponse.json(didNumber, { status: 201 })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return NextResponse.json(
        { error: 'DID number already exists' },
        { status: 409 }
      )
    }

    console.error('Error creating DID number:', error)
    return NextResponse.json(
      { error: 'Failed to create DID number' },
      { status: 500 }
    )
  }
}
