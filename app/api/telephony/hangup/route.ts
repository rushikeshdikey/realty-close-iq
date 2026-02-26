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
    id: user.id,
    sub: user.id,
    email: user.email ?? '',
    name: user.name ?? '',
    role: user.role ?? '',
    builderId: user.builderId ?? '',
    iat: now,
    exp: now + 60 * 60,
  }

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url')
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = createHmac('sha256', secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64url')

  return `${encodedHeader}.${encodedPayload}.${signature}`
}

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const sessionId = body?.sessionId as string | undefined
    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    }

    const secret = process.env.NEXTAUTH_SECRET
    if (!secret) {
      return NextResponse.json(
        { error: 'NEXTAUTH_SECRET is not configured' },
        { status: 500 }
      )
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || process.env.BACKEND_URL || 'http://localhost:8000'
    const token = signBackendToken(session.user as SessionUser, secret)

    const backendRes = await fetch(`${backendUrl}/api/v1/telephony/hangup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sessionId }),
      cache: 'no-store',
    })

    const data = await backendRes.json().catch(() => ({}))
    if (!backendRes.ok) {
      return NextResponse.json(
        { error: data?.detail || data?.error || 'Failed to hang up call' },
        { status: backendRes.status }
      )
    }

    return NextResponse.json(data, { status: 200 })
  } catch (error) {
    console.error('Failed to proxy telephony hangup:', error)
    return NextResponse.json(
      { error: 'Failed to hang up call' },
      { status: 500 }
    )
  }
}
