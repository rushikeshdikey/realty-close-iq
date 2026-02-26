import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any
  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q')?.trim()

  if (!q || q.length < 2) {
    return NextResponse.json({ leads: [], projects: [] })
  }

  const [leads, projects] = await Promise.all([
    prisma.lead.findMany({
      where: {
        builderId: user.builderId,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, phone: true, status: true },
      take: 5,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.project.findMany({
      where: {
        builderId: user.builderId,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { location: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, location: true },
      take: 5,
      orderBy: { createdAt: 'desc' },
    }),
  ])

  return NextResponse.json({ leads, projects })
}
