import { auth } from '@/lib/auth'
import { draftWhatsAppMessage } from '@/lib/claude'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { leadName, callSummary, nextAction } = await request.json()

    if (!leadName || !callSummary) {
      return NextResponse.json(
        { error: 'leadName and callSummary are required' },
        { status: 400 }
      )
    }

    const message = await draftWhatsAppMessage(
      leadName,
      callSummary,
      nextAction || ''
    )

    return NextResponse.json({ message })
  } catch (error) {
    console.error('WhatsApp draft error:', error)
    return NextResponse.json({ error: 'Failed to generate message' }, { status: 500 })
  }
}
