import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { translateText } from '@/lib/sarvam'

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { text, sourceLanguage, targetLanguage } = await request.json()

    if (!text || !targetLanguage) {
      return NextResponse.json(
        { error: 'text and targetLanguage are required' },
        { status: 400 }
      )
    }

    const translatedText = await translateText(
      text,
      sourceLanguage || 'en-IN',
      targetLanguage
    )

    return NextResponse.json({ translatedText })
  } catch (error) {
    console.error('Translation failed:', error)
    return NextResponse.json(
      { error: 'Translation failed' },
      { status: 500 }
    )
  }
}
