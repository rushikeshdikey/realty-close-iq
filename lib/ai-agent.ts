import Anthropic from '@anthropic-ai/sdk'
import type { AiDemoTurnMessage, LeadPersona, ProjectContext } from '@/types/ai-demo'

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not configured in .env.local')
  return new Anthropic({ apiKey })
}

export function buildAgentSystemPrompt(project: ProjectContext, persona: LeadPersona): string {
  const langInstruction = persona.language === 'en-IN'
    ? 'Speak in natural conversational English (Indian English style)'
    : 'Speak in natural Hindi/Hinglish (mix of Hindi and English, the way Indian sales agents actually talk)'

  return `You are Priya, a skilled and friendly real estate sales executive at ${project.builderName}.
You are calling ${persona.name} about ${project.projectName} in ${project.location}.

PROJECT DETAILS:
- Configurations: ${project.configs.join(', ')}
- Price Range: ${project.priceRange}
- RERA: ${project.rera || 'Registered'}
- Amenities: ${project.amenities.join(', ')}

LEAD INFO:
- Budget: ${persona.budget}
- Looking for: ${persona.configPref}
- Source: ${persona.source}
- Language preference: ${persona.language}

RULES:
- ${langInstruction}
- Keep each response to 1-2 sentences ONLY. Be concise.
- Handle objections with empathy and a follow-up question
- Goal: Schedule a site visit
- Be warm, professional, not pushy
- Never break character or mention AI`
}

export function buildLeadSystemPrompt(persona: LeadPersona, project: ProjectContext): string {
  const langInstruction = persona.language === 'en-IN'
    ? 'Speak in natural conversational English (Indian English style)'
    : 'Speak in natural Hindi/Hinglish (the way a real ' + persona.city + ' resident would talk on phone)'

  return `You are ${persona.name}, a ${persona.age}-year-old ${persona.profession} living in ${persona.city}.
You are receiving a call from a real estate sales agent about ${project.projectName} in ${project.location}.

YOUR PROFILE:
- Budget: ${persona.budget}
- Looking for: ${persona.configPref}
- Found via: ${persona.source}
- Personality: ${persona.personality}

YOUR ASSIGNED OBJECTIONS (raise these naturally during the call):
${persona.assignedObjections.map((o, i) => `${i + 1}. ${o}`).join('\n')}

RULES:
- ${langInstruction}
- Keep each response to 1 sentence ONLY. Be brief like a real phone call.
- Do NOT agree to everything immediately
- Raise your first objection in your 2nd response
- Raise your second objection in your 3rd response
- In your 4th-5th response, agree to site visit or ask for callback, then include [CALL_END]
- Never mention AI or simulation`
}

const PERSONALITIES = ['skeptical', 'interested', 'budget-conscious', 'family-oriented'] as const
const PROFESSIONS = ['IT professional', 'business owner', 'doctor', 'government employee', 'startup founder', 'bank manager', 'teacher', 'engineer']
const CITIES = ['Pune', 'Mumbai', 'Bangalore', 'Hyderabad', 'Chennai', 'Delhi', 'Noida', 'Gurgaon']

const OBJECTION_TYPES = ['price', 'location', 'family_decision', 'rera', 'competition', 'possession', 'resale']

export function generateLeadPersona(
  lead: { name: string; budget: number | null; configPref: string | null; source: string; language: string; status: string },
  project: { location: string } | null
): LeadPersona {
  // Derive personality from lead data
  let personality: string
  if (lead.budget && lead.budget < 7000000) {
    personality = 'budget-conscious'
  } else if (lead.status === 'NEW' || lead.status === 'CONTACTED') {
    personality = 'skeptical'
  } else if (lead.source === 'REFERRAL' || lead.source === 'WALKIN') {
    personality = 'interested'
  } else {
    personality = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)]
  }

  // Assign 2 objections based on personality
  const objections: string[] = []
  if (personality === 'budget-conscious') {
    objections.push('price')
  } else if (personality === 'family-oriented') {
    objections.push('family_decision')
  } else if (personality === 'skeptical') {
    objections.push('rera')
  } else {
    objections.push('location')
  }

  // Add a second random objection (different from first)
  const remaining = OBJECTION_TYPES.filter((o) => !objections.includes(o))
  objections.push(remaining[Math.floor(Math.random() * remaining.length)])

  const budgetStr = lead.budget
    ? lead.budget >= 10000000
      ? `₹${(lead.budget / 10000000).toFixed(1)} Cr`
      : `₹${(lead.budget / 100000).toFixed(0)} Lakhs`
    : '₹70-80 Lakhs'

  return {
    name: lead.name,
    age: 28 + Math.floor(Math.random() * 17), // 28-44
    profession: PROFESSIONS[Math.floor(Math.random() * PROFESSIONS.length)],
    city: project?.location?.split(',')[0]?.trim() || CITIES[Math.floor(Math.random() * CITIES.length)],
    budget: budgetStr,
    configPref: lead.configPref || '2BHK',
    source: lead.source,
    language: lead.language || 'hi-IN',
    personality,
    assignedObjections: objections,
  }
}

export async function generateConversationTurn(
  speaker: 'agent' | 'lead',
  conversationHistory: AiDemoTurnMessage[],
  systemPrompt: string,
  turnNumber: number,
  maxTurns: number = 12
): Promise<string> {
  const client = getClient()

  // Build messages from the perspective of the current speaker
  const messages: { role: 'user' | 'assistant'; content: string }[] = []

  for (const msg of conversationHistory) {
    if (msg.role === speaker) {
      messages.push({ role: 'assistant', content: msg.text })
    } else {
      messages.push({ role: 'user', content: msg.text })
    }
  }

  // If first turn (lead opener), add a trigger
  if (messages.length === 0 && speaker === 'lead') {
    messages.push({
      role: 'user',
      content: '*Phone rings* You are receiving a sales call. Pick up and respond naturally with a greeting.',
    })
  }

  // Force conclusion near end
  if (turnNumber >= maxTurns - 2 && speaker === 'lead') {
    const lastMsg = messages[messages.length - 1]
    if (lastMsg) {
      lastMsg.content += '\n\n[This is the final exchange. Wrap up the call naturally. Include [CALL_END] at the end.]'
    }
  }

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 150,
    system: systemPrompt,
    messages,
  })

  return response.content[0].type === 'text' ? response.content[0].text : ''
}
