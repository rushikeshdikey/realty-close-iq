import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import {
  buildAgentSystemPrompt,
  buildLeadSystemPrompt,
  generateConversationTurn,
} from '@/lib/ai-agent'
import { textToSpeech } from '@/lib/sarvam'
import { detectObjection } from '@/lib/objection-detector'
import type { AiDemoTurnRequest } from '@/types/ai-demo'

const MAX_TURNS = 12

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body: AiDemoTurnRequest = await request.json()
    const { speaker, conversationHistory, turnNumber, leadPersona, projectContext } = body

    // Build the appropriate system prompt
    const systemPrompt =
      speaker === 'agent'
        ? buildAgentSystemPrompt(projectContext, leadPersona)
        : buildLeadSystemPrompt(leadPersona, projectContext)

    // Generate dialogue text
    let text = await generateConversationTurn(
      speaker,
      conversationHistory,
      systemPrompt,
      turnNumber,
      MAX_TURNS
    )

    // Check for conversation end marker
    const isConversationOver = text.includes('[CALL_END]') || turnNumber >= MAX_TURNS - 1
    text = text.replace(/\[CALL_END\]/g, '').trim()

    // Detect objections (only on lead turns)
    const detectedObjection = speaker === 'lead' ? detectObjection(text) : null

    // Determine suggested outcome near end
    let suggestedOutcome: string | undefined
    if (isConversationOver) {
      const lowerText = text.toLowerCase()
      if (lowerText.includes('site visit') || lowerText.includes('dekhne') || lowerText.includes('aate hain')) {
        suggestedOutcome = 'SITE_VISIT_FIXED'
      } else if (lowerText.includes('callback') || lowerText.includes('baad mein') || lowerText.includes('sochna')) {
        suggestedOutcome = 'CALLBACK_REQUESTED'
      } else {
        suggestedOutcome = 'CONNECTED'
      }
    }

    // Generate TTS audio with different voices
    const ttsLanguage = leadPersona.language || 'hi-IN'
    const ttsSpeaker = speaker === 'agent' ? 'priya' : 'aditya'

    // Sanitize text for TTS — remove chars that get read literally
    const ttsText = text
      .replace(/[-–—]/g, ' ')    // hyphens read as "minus"
      .replace(/[*_#]/g, '')     // markdown chars
      .replace(/₹/g, 'rupees ') // rupee symbol
      .replace(/\s+/g, ' ')     // collapse spaces
      .trim()

    let audio = ''
    try {
      console.log(`[AI-DEMO] TTS: speaker=${ttsSpeaker}, lang=${ttsLanguage}, text="${ttsText.slice(0, 50)}..."`)
      audio = await textToSpeech(ttsText, ttsLanguage, ttsSpeaker)
      console.log(`[AI-DEMO] TTS success: audio length=${audio.length}`)
    } catch (err: any) {
      console.error('[AI-DEMO] TTS failed:', err.message || err)
    }

    return NextResponse.json({
      text,
      audio,
      detectedObjection,
      isConversationOver,
      suggestedOutcome,
    })
  } catch (error) {
    console.error('Failed to generate turn:', error)
    return NextResponse.json(
      { error: 'Failed to generate conversation turn' },
      { status: 500 }
    )
  }
}
