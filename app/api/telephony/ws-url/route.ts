import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const backendUrl =
      process.env.NEXT_PUBLIC_API_URL ||
      process.env.BACKEND_URL ||
      'http://localhost:8000'

    // Convert http(s) to ws(s)
    const wsUrl = backendUrl
      .replace(/^https:\/\//, 'wss://')
      .replace(/^http:\/\//, 'ws://')
      .replace(/\/$/, '') // remove trailing slash

    return NextResponse.json({ wsUrl })
  } catch {
    return NextResponse.json(
      { error: 'Failed to get WebSocket URL' },
      { status: 500 }
    )
  }
}
