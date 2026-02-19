import Anthropic from '@anthropic-ai/sdk'

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not configured in .env.local')
  }
  return new Anthropic({ apiKey })
}

export async function generateCallBrief(
  lead: {
    name: string
    budget: number | null
    configPref: string | null
    source: string
    language: string
  },
  previousCalls: {
    outcome: string
    objectionsHit: string[]
    aiSummary: string | null
  }[]
) {
  const prompt = `
You are an expert real estate sales coach. Generate a concise pre-call brief for a sales agent
who is about to call a potential buyer. Write in a mix of Hindi and English (Hinglish)
as Indian real estate agents commonly communicate.

LEAD PROFILE:
- Name: ${lead.name}
- Budget: ₹${lead.budget ? (lead.budget / 100000).toFixed(0) + ' Lakhs' : 'Not specified'}
- Config Interest: ${lead.configPref || 'Not specified'}
- Lead Source: ${lead.source}
- Lead Language: ${lead.language}
- Previous Call Count: ${previousCalls.length}
${previousCalls.length > 0 ? `- Last Call Outcome: ${previousCalls[0].outcome}` : ''}
${previousCalls.length > 0 && previousCalls[0].objectionsHit.length > 0 ? `- Previous Objections: ${previousCalls[0].objectionsHit.join(', ')}` : ''}
${previousCalls.length > 0 && previousCalls[0].aiSummary ? `- Last Call Summary: ${previousCalls[0].aiSummary}` : ''}

Generate a brief with EXACTLY 3 short bullet points:
1. Who this lead is and their key interest
2. What happened in previous calls (or "Fresh lead, first contact" if none)
3. The ONE thing to focus on in this call (specific action/angle to push)

Keep each point under 20 words. Be specific and actionable. Use natural Hinglish.
Format as JSON: { "points": ["...", "...", "..."], "suggestedOpener": "..." }
`

  const message = await getClient().messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Failed to parse AI response')

  return JSON.parse(jsonMatch[0])
}

export async function generateObjectionScript(
  objectionType: string,
  leadProfile: { budget: number | null; configPref: string | null },
  projectDetails: { name: string; location: string; rera: string | null; amenities: string[] }
) {
  const prompt = `
You are India's top real estate sales trainer. Generate 3 response options for handling
this specific objection from a potential buyer. The agent needs word-for-word scripts.

OBJECTION TYPE: ${objectionType}
LEAD BUDGET: ₹${leadProfile.budget ? (leadProfile.budget / 100000).toFixed(0) : '?'} Lakhs
LEAD CONFIG INTEREST: ${leadProfile.configPref || '2/3 BHK'}
PROJECT: ${projectDetails.name} in ${projectDetails.location}
RERA: ${projectDetails.rera || 'Registered'}
AMENITIES: ${projectDetails.amenities.join(', ')}

Generate 3 different script responses (ranked: EMI angle, Value stacking, Competitor comparison):
Each script should be:
- Natural conversational Hindi/Hinglish (not formal)
- Under 50 words
- End with a question to re-engage the customer

Return JSON:
{
  "scripts": [
    { "angle": "EMI Breakdown", "script": "...", "followupQuestion": "..." },
    { "angle": "Value Stack", "script": "...", "followupQuestion": "..." },
    { "angle": "Market Comparison", "script": "...", "followupQuestion": "..." }
  ]
}
`

  const message = await getClient().messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 800,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Failed to parse AI response')

  return JSON.parse(jsonMatch[0])
}

export async function generateCallSummary(
  transcript: string,
  outcome: string,
  agentNotes: string
) {
  const prompt = `
You are a CRM assistant for a real estate sales team in India.
Analyze this call transcript and generate a structured summary.

TRANSCRIPT:
${transcript}

AGENT NOTES: ${agentNotes}
CALL OUTCOME: ${outcome}

Generate a structured summary as JSON:
{
  "summary": "3-sentence summary of what happened in the call",
  "buyerSentiment": "HOT | WARM | COLD | LOST",
  "keyInsights": ["insight 1", "insight 2"],
  "objectionsRaised": ["objection1", "objection2"],
  "nextAction": "Specific next action with timeframe",
  "suggestedFollowUpMessage": "WhatsApp message to send in English (will be translated)"
}
`

  const message = await getClient().messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 800,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Failed to parse AI response')

  return JSON.parse(jsonMatch[0])
}

export async function draftWhatsAppMessage(
  leadName: string,
  callSummary: string,
  nextAction: string
) {
  const prompt = `
Draft a short, warm WhatsApp follow-up message from a real estate sales agent to ${leadName}.
Context: ${callSummary}
Next step agreed: ${nextAction}

Requirements:
- Friendly, not pushy
- Under 60 words
- End with a soft call to action
- Do not use emojis excessively (max 2)
- Output ONLY the message text, nothing else
`

  const message = await getClient().messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 300,
    messages: [{ role: 'user', content: prompt }],
  })

  return message.content[0].type === 'text' ? message.content[0].text : ''
}
