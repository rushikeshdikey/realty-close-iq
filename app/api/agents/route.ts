import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const agents = await prisma.agent.findMany({
    where: { builderId: user.builderId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      language: true,
      _count: { select: { leads: true, callSessions: true } },
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(agents)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  if (user.role !== 'BUILDER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { name, email, phone, password, role, language } = body

    if (!name || !email || !phone || !password) {
      return NextResponse.json(
        { error: 'name, email, phone, and password are required' },
        { status: 400 }
      )
    }

    const existing = await prisma.agent.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        { error: 'An agent with this email already exists' },
        { status: 409 }
      )
    }

    const passwordHash = await bcrypt.hash(password, 10)

    const agent = await prisma.agent.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role: role || 'AGENT',
        language: language || 'hi-IN',
        builderId: user.builderId,
      },
    })

    return NextResponse.json(
      { id: agent.id, name: agent.name, email: agent.email },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error creating agent:', error)
    return NextResponse.json({ error: 'Failed to create agent' }, { status: 500 })
  }
}
