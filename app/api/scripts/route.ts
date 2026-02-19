import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const scripts = await prisma.script.findMany({
    where: {
      OR: [
        { isGlobal: true },
        { project: { builderId: user.builderId } },
      ],
    },
    include: {
      project: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(scripts)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { type, title, content, trigger, projectId, isGlobal } = body

    if (!type || !title || !content) {
      return NextResponse.json(
        { error: 'type, title, and content are required' },
        { status: 400 }
      )
    }

    const script = await prisma.script.create({
      data: {
        type,
        title,
        content,
        trigger: trigger || null,
        projectId: projectId || null,
        isGlobal: isGlobal ?? false,
      },
    })

    return NextResponse.json(script, { status: 201 })
  } catch (error) {
    console.error('Error creating script:', error)
    return NextResponse.json({ error: 'Failed to create script' }, { status: 500 })
  }
}
