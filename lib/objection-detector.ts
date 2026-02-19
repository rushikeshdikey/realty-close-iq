export const OBJECTION_KEYWORDS: Record<string, string[]> = {
  price: [
    'mehenga', 'costly', 'expensive', 'bahut zyada', 'price kam karo',
    'budget nahi', 'afford nahi', 'thoda kam', 'discount', 'negotiate',
    'rate kam', 'price down', 'bahut mehenga', 'itna nahi',
  ],
  location: [
    'location', 'far', 'door', 'connectivity', 'metro nahi', 'traffic',
    'office se door', 'school', 'hospital', 'duur hai', 'location sahi nahi',
  ],
  family_decision: [
    'sochna hai', 'wife se baat', 'husband se baat', 'family decision',
    'parents se poochna', 'discuss karna hai', 'time chahiye', 'baad mein',
    'abhi nahi', 'later', 'think karna', 'ghar pe baat',
  ],
  rera: [
    'rera', 'legal', 'registered', 'authentic', 'scam', 'fraud',
    'safe hai', 'government approved', 'papers', 'documents',
  ],
  competition: [
    'godrej', 'prestige', 'lodha', 'sobha', 'dosti', 'hiranandani',
    'other project', 'doosra project', 'compare kar raha', 'better option',
  ],
  possession: [
    'possession kab', 'delivery', 'kabhi nahi dete', 'delay', 'late',
    'ready possession', 'under construction', 'completion date', 'handover',
  ],
  resale: [
    'resale value', 'appreciation', 'investment', 'return', 'rent',
    'rental income', 'future value', 'sell kar sakte', 'roi',
  ],
}

export function detectObjection(transcript: string): string | null {
  const lowerTranscript = transcript.toLowerCase()
  for (const [objectionType, keywords] of Object.entries(OBJECTION_KEYWORDS)) {
    if (keywords.some((kw) => lowerTranscript.includes(kw))) {
      return objectionType
    }
  }
  return null
}

export function getObjectionLabel(type: string): string {
  const labels: Record<string, string> = {
    price: 'Price Objection',
    location: 'Location Concern',
    family_decision: 'Family Decision',
    rera: 'RERA / Legal',
    competition: 'Competitor Comparison',
    possession: 'Possession Timeline',
    resale: 'Resale / Investment',
  }
  return labels[type] || type
}
