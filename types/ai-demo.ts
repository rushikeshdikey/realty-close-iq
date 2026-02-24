export interface AiDemoTurnMessage {
  role: 'agent' | 'lead'
  text: string
  timestamp: number
}

export interface LeadPersona {
  name: string
  age: number
  profession: string
  city: string
  budget: string
  configPref: string
  source: string
  language: string
  personality: string
  assignedObjections: string[]
}

export interface ProjectContext {
  builderName: string
  projectName: string
  location: string
  rera: string | null
  amenities: string[]
  priceRange: string
  configs: string[]
}

export interface AiDemoInitResponse {
  sessionId: string
  leadPersona: LeadPersona
  projectContext: ProjectContext
}

export interface AiDemoTurnRequest {
  leadId: string
  sessionId: string
  conversationHistory: AiDemoTurnMessage[]
  turnNumber: number
  speaker: 'agent' | 'lead'
  leadPersona: LeadPersona
  projectContext: ProjectContext
}

export interface AiDemoTurnResponse {
  text: string
  audio: string
  detectedObjection: string | null
  isConversationOver: boolean
  suggestedOutcome?: string
}

export type AiDemoStatus =
  | 'idle'
  | 'initializing'
  | 'running'
  | 'generating'
  | 'playing-audio'
  | 'paused'
  | 'completed'
  | 'error'

export interface AiDemoState {
  status: AiDemoStatus
  sessionId: string | null
  conversationHistory: AiDemoTurnMessage[]
  turnNumber: number
  currentSpeaker: 'agent' | 'lead' | null
  detectedObjections: string[]
  leadPersona: LeadPersona | null
  projectContext: ProjectContext | null
  error: string | null
  durationSeconds: number
  suggestedOutcome: string | null
}
