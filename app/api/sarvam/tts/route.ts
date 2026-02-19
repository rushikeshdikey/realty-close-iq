import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { textToSpeech } from '@/lib/sarvam'

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { text, language } = await request.json()

    if (!text || !language) {
      return NextResponse.json(
        { error: 'text and language are required' },
        { status: 400 }
      )
    }

    if (text.length > 5000) {
      return NextResponse.json(
        { error: 'Text exceeds maximum length of 5000 characters' },
        { status: 400 }
      )
    }

    const audio = await textToSpeech(text, language)

    return NextResponse.json({ audio })
  } catch (error) {
    console.error('TTS failed:', error)
    return NextResponse.json(
      { error: 'Text-to-speech conversion failed' },
      { status: 500 }
    )
  }
}
