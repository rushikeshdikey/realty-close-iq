import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Return the API key securely (only via authenticated API call)
  return NextResponse.json({
    apiKey: process.env.SARVAM_API_KEY,
  })
}
