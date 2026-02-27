import { createHmac } from 'crypto'
import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

type SessionUser = {
  id: string
  name?: string | null
  email?: string | null
  role?: string
  builderId?: string
}

function signBackendToken(user: SessionUser, secret: string): string {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload = {
    id: user.id, sub: user.id, email: user.email ?? '', name: user.name ?? '',
    role: user.role ?? '', builderId: user.builderId ?? '', iat: now, exp: now + 60 * 60,
  }
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url')
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = createHmac('sha256', secret).update(`${encodedHeader}.${encodedPayload}`).digest('base64url')
  return `${encodedHeader}.${encodedPayload}.${signature}`
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || process.env.BACKEND_URL || 'http://localhost:8000'
    const secret = process.env.NEXTAUTH_SECRET!
    const token = signBackendToken(session.user as SessionUser, secret)

    const res = await fetch(`${backendUrl}/api/v1/leads/${id}/score`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json({ error: data?.detail || 'Failed to fetch lead score', backend: data }, { status: res.status })
    }
    return NextResponse.json(data)
  } catch (error) {
    console.error('Failed to fetch lead score:', error)
    return NextResponse.json({ error: 'Failed to fetch lead score' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || process.env.BACKEND_URL || 'http://localhost:8000'
    const secret = process.env.NEXTAUTH_SECRET!
    const token = signBackendToken(session.user as SessionUser, secret)

    const res = await fetch(`${backendUrl}/api/v1/leads/${id}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json({ error: data?.detail || 'Failed to trigger lead scoring', backend: data }, { status: res.status })
    }
    return NextResponse.json(data)
  } catch (error) {
    console.error('Failed to trigger lead scoring:', error)
    return NextResponse.json({ error: 'Failed to trigger lead scoring' }, { status: 500 })
  }
}
