import type {
  Builder,
  Agent,
  Project,
  Unit,
  Lead,
  CallSession,
  Script,
  FollowUp,
  Role,
  LeadSource,
  LeadStatus,
  UnitStatus,
  CallOutcome,
  ScriptType,
  FollowUpType,
} from '@prisma/client'

export type {
  Builder,
  Agent,
  Project,
  Unit,
  Lead,
  CallSession,
  Script,
  FollowUp,
  Role,
  LeadSource,
  LeadStatus,
  UnitStatus,
  CallOutcome,
  ScriptType,
  FollowUpType,
}

// Extended types with relations
export type LeadWithRelations = Lead & {
  project?: Project | null
  agent?: Agent | null
  callSessions?: CallSession[]
  followUps?: FollowUp[]
}

export type CallSessionWithRelations = CallSession & {
  lead: Lead
  agent: Agent
}

export type ProjectWithUnits = Project & {
  units: Unit[]
}

// API response types
export interface AiBriefResponse {
  points: string[]
  suggestedOpener: string
}

export interface ObjectionScriptResponse {
  scripts: {
    angle: string
    script: string
    followupQuestion: string
  }[]
}

export interface CallSummaryResponse {
  summary: string
  buyerSentiment: 'HOT' | 'WARM' | 'COLD' | 'LOST'
  keyInsights: string[]
  objectionsRaised: string[]
  nextAction: string
  suggestedFollowUpMessage: string
}

// Call screen state
export interface CallScreenState {
  isCallActive: boolean
  durationSeconds: number
  transcript: string
  currentChunk: string
  detectedObjection: string | null
  activeObjectionCard: ObjectionScriptResponse | null
  checklist: {
    opened: boolean
    budgetAsked: boolean
    projectPresented: boolean
    objectionHandled: boolean
    siteVisitAsked: boolean
    nextStepSet: boolean
  }
  isMicActive: boolean
  isGeneratingScript: boolean
  callSessionId: string | null
}

// Session user type
export interface SessionUser {
  id: string
  name: string
  email: string
  role: Role
  builderId: string
}
