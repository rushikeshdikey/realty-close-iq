import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  const projects = await prisma.project.findMany({
    where: { builderId: user.builderId },
    include: {
      _count: { select: { units: true, leads: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(projects)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  try {
    const body = await request.json()
    const { name, location, rera, description, amenities } = body

    if (!name || !location) {
      return NextResponse.json(
        { error: 'name and location are required' },
        { status: 400 }
      )
    }

    const project = await prisma.project.create({
      data: {
        name,
        location,
        rera: rera || null,
        description: description || null,
        amenities: amenities || [],
        builderId: user.builderId,
      },
    })

    return NextResponse.json(project, { status: 201 })
  } catch (error) {
    console.error('Error creating project:', error)
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 })
  }
}
