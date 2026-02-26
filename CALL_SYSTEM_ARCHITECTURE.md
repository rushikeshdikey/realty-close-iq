# Call Management System - Architecture Overview

## System Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Next.js/React)                    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                    LEADS PAGE (/leads)                       │  │
│  │  ┌─────────────────────────────────────────────────────────┐ │  │
│  │  │            LeadsTableClient Component                 │ │  │
│  │  │  ┌──────────────────────────────────────────────────┐ │ │  │
│  │  │  │ Leads Table with Actions Column                │ │ │  │
│  │  │  │ Each row: [Name] [Phone] [...] [Phone Icon]    │ │ │  │
│  │  │  │                          ↓ onClick             │ │ │  │
│  │  │  │         ┌─────────────────────────────────┐   │ │ │  │
│  │  │  │         │  QuickCallModal Component       │   │ │ │  │
│  │  │  │         │  [Lead Name] [Phone]            │   │ │ │  │
│  │  │  │         │  [Call Button] [Cancel]         │   │ │ │  │
│  │  │  │         └──────────┬──────────────────────┘   │ │ │  │
│  │  │  │                    ↓ onClick "Call"          │ │ │  │
│  │  │  │         POST /api/calls ({leadId})          │ │ │  │
│  │  │  │         POST /api/telephony/initiate        │ │ │  │
│  │  │  │                    ↓                         │ │ │  │
│  │  │  │         window.location.href = '/call/...'  │ │ │  │
│  │  │  └──────────────────────────────────────────────┘ │ │  │
│  │  └─────────────────────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │           ACTIVE CALL PAGE (/call/[leadId]/[sessionId])     │  │
│  │  ┌─────────────────────────────────────────────────────────┐ │  │
│  │  │              ActiveCallView Component                 │ │  │
│  │  │  ┌──────────────┬──────────────┬──────────────────┐   │ │  │
│  │  │  │   CallPanel  │ CallTranscript│  AIInsights    │   │ │  │
│  │  │  │              │               │                │   │ │  │
│  │  │  │ Lead Info    │ Messages:     │ Real-time:     │   │ │  │
│  │  │  │ Duration     │ Agent says... │ Objections     │   │ │  │
│  │  │  │ Status       │ Lead asks...  │ Sentiment      │   │ │  │
│  │  │  │              │               │ Milestones     │   │ │  │
│  │  │  │ Controls:    │               │ Next Actions   │   │ │  │
│  │  │  │ • Mic        │ Auto-scroll   │ Summary Stats  │   │ │  │
│  │  │  │ • Volume     │ to latest     │                │   │ │  │
│  │  │  │ • End Call   │               │                │   │ │  │
│  │  │  └──────────────┴──────────────┴──────────────────┘   │ │  │
│  │  │                                                        │ │  │
│  │  │    WebSocket ↓ Connection to backend                 │ │  │
│  │  │    Real-time updates for transcript & insights       │ │  │
│  │  │                                                        │ │  │
│  │  │                    End Call Button Clicked            │ │  │
│  │  │                          ↓                             │ │  │
│  │  │    PATCH /api/calls/{sessionId} (update status)      │ │  │
│  │  │    POST /api/calls/{sessionId}/analyze (get analysis)│ │  │
│  │  │                          ↓                             │ │  │
│  │  │  ┌────────────────────────────────────────────────┐   │ │  │
│  │  │  │      CallSummaryModal Component                │   │ │  │
│  │  │  │  [Outcome Badge] [Sentiment] [Duration] [Time] │   │ │  │
│  │  │  │  Call Summary Text                             │   │ │  │
│  │  │  │  Objections Detected:                          │   │ │  │
│  │  │  │    • Price objection                           │   │ │  │
│  │  │  │    • Timeline concerns                         │   │ │  │
│  │  │  │  Key Takeaways:                                │   │ │  │
│  │  │  │    • Lead interested but budget constrained    │   │ │  │
│  │  │  │  Next Action:                                  │   │ │  │
│  │  │  │    • Schedule follow-up Q1 2026               │   │ │  │
│  │  │  │  [Play Recording] [Send SMS] [Schedule] [Close]│   │ │  │
│  │  │  └────────────────────────────────────────────────┘   │ │  │
│  │  │                                                        │ │  │
│  │  │         onClick Close → Navigate to /leads           │ │  │
│  │  └─────────────────────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │              DIALER PAGE (/dialer)                          │  │
│  │  ┌─────────────────────────────────────────────────────────┐ │  │
│  │  │              DialerPad Component                      │ │  │
│  │  │  [1] [2 ABC] [3 DEF]                                 │ │  │
│  │  │  [4] [5]     [6]                                     │ │  │
│  │  │  [7] [8]     [9]     [* #]                          │ │  │
│  │  │  [←Delete] [0] [Clear]                              │ │  │
│  │  │                                                      │ │  │
│  │  │  Display: (555) 123-4567  (max 15 chars)           │ │  │
│  │  │  Duration timer: 00:00                             │ │  │
│  │  │  [Call Button]                                      │ │  │
│  │  └─────────────────────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
                               │
                               │ Network
                               ↓
┌─────────────────────────────────────────────────────────────────────┐
│                    BACKEND (FastAPI/Python)                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │              Call Router (/api/telephony)                │  │
│  │  POST /initiate                                           │  │
│  │    └→ Telnyx API: Create call                           │  │
│  │       └→ Return sessionId, callId                       │  │
│  │  PATCH /hangup                                           │  │
│  │    └→ Telnyx API: Hang up call                         │  │
│  │  POST /webhook                                           │  │
│  │    └→ Verify ED25519 signature                         │  │
│  │    └→ Handle call events (initiated, ringing, answered) │  │
│  │    └→ Broadcast via WebSocket                          │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │            Settings Router (/api/v1/settings)            │  │
│  │  GET /did-numbers                                         │  │
│  │    └→ List all DID numbers for builder                 │  │
│  │  POST /did-numbers                                       │  │
│  │    └→ Add new DID number                               │  │
│  │  PATCH /did-numbers/{did_id}                             │  │
│  │    └→ Assign to agent, toggle active                  │  │
│  │  DELETE /did-numbers/{did_id}                            │  │
│  │    └→ Remove DID number                                │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │          Call Session Management (/api/calls)           │  │
│  │  POST /calls                                              │  │
│  │    └→ Create call session (stores lead, agent, did)     │  │
│  │  PATCH /calls/{sessionId}                                │  │
│  │    └→ Update session (status, outcome)                 │  │
│  │  POST /calls/{sessionId}/analyze                         │  │
│  │    └→ Call AI analysis service                         │  │
│  │    └→ Generate objection detection + summary           │  │
│  │  GET /calls/{sessionId}/recording                        │  │
│  │    └→ Fetch call recording from Telnyx                │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │          AI Analysis Service                             │  │
│  │  analyze_call_transcript()                                │  │
│  │    └→ Claude API: Get outcome, sentiment, summary      │  │
│  │  detect_objections_real_time()                           │  │
│  │    └→ Claude API: Detect objections on transcript     │  │
│  │  generate_follow_up_message()                            │  │
│  │    └→ Claude API: Create follow-up SMS text          │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │          Telephony Service                               │  │
│  │  verify_webhook_signature()                               │  │
│  │    └→ ED25519 signature verification                    │  │
│  │  get_recording()                                          │  │
│  │    └→ Download MP3 from Telnyx                         │  │
│  │  initiate_call()                                          │  │
│  │    └→ Telnyx Call Control API                         │  │
│  │  handle_call_events()                                     │  │
│  │    └→ Process webhook events                           │  │
│  │    └→ Broadcast to WebSocket clients                  │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │          WebSocket Manager (/ws/calls/{sessionId})       │  │
│  │  Real-time message broadcasting:                          │  │
│  │    ├→ Transcript messages (agent/lead)                 │  │
│  │    ├→ AI insights (objections, sentiment, milestones)  │  │
│  │    ├→ Call status updates                              │  │
│  │    └→ Call recording saved events                      │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │            Database (PostgreSQL)                        │  │
│  │  CallSession                                              │  │
│  │    ├→ id, leadId, agentId, didId                      │  │
│  │    ├→ telnyxCallId, sessionStatus                     │  │
│  │    ├→ startTime, endTime, duration                    │  │
│  │    ├→ recordingUrl, transcript, analysis              │  │
│  │    └→ outcome, sentiment, objections                  │  │
│  │  Lead                                                     │  │
│  │    ├→ id, name, phone, email, budget                 │  │
│  │    ├→ status, source, project                        │  │
│  │    └→ callHistory (← CallSession.leadId)             │  │
│  │  DIDNumber                                                │  │
│  │    ├→ id, phone number, assignedAgent                 │  │
│  │    ├→ isActive, createdAt, updatedAt                 │  │
│  │    └→ usage statistics                                │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
                               │
                               │ External APIs
                               ↓
┌─────────────────────────────────────────────────────────────────────┐
│                    EXTERNAL SERVICES                               │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │  Telnyx (Telephony)                                       │  │
│  │    • Voice API: Initiate outbound calls                 │  │
│  │    • Webhook: Call events (initiated, ringing, etc)   │  │
│  │    • Recording: Download call recordings               │  │
│  │    • DID Management: Manage phone numbers             │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │  Claude AI (Anthropic)                                     │  │
│  │    • Transcript analysis                                 │  │
│  │    • Objection detection                               │  │
│  │    • Sentiment analysis                                │  │
│  │    • Follow-up SMS generation                          │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │  Sarvam AI (Speech)                                        │  │
│  │    • Speech-to-text conversion                          │  │
│  │    • Text-to-speech for agent responses               │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
App (Layout)
├── (dashboard)
│   ├── leads
│   │   ├── page.tsx (Server)
│   │   │   └── LeadsTableClient (Client)
│   │   │       ├── QuickCallModal
│   │   │       │   └── CallInitiator
│   │   │       └── [id]
│   │   │           └── page.tsx
│   │   │
│   │   └── leads-table-client.tsx (Client)
│   │       ├── QuickCallModal
│   │       │   └── CallInitiator
│   │       └── CallActionButton
│   │
│   ├── call
│   │   ├── [leadId]
│   │   │   ├── [sessionId]
│   │   │   │   ├── page.tsx (Server)
│   │   │   │   │   └── ActiveCallView
│   │   │   │   │       ├── CallPanel
│   │   │   │   │       ├── CallTranscript
│   │   │   │   │       └── AIInsights
│   │   │   │   └── page.tsx (Client: Shows CallSummaryModal)
│   │   │   │       └── CallSummaryModal
│   │   │   │
│   │   │   └── ai-demo
│   │   │       └── page.tsx (Demo with simulated data)
│   │   │
│   │   └── layout.tsx
│   │
│   ├── dialer
│   │   └── page.tsx
│   │       ├── DialerPad
│   │       ├── CallHistory
│   │       └── Quick Links
│   │
│   └── layout.tsx (Dashboard layout with nav)
```

## Data Flow Sequence Diagrams

### 1. Call Initiation
```
User (Leads Page) 
    ↓ Click phone icon
[LeadsTableClient - quoting  QuickCallModal] 
    ↓ Input phone number
[CallInitiator.initiateCall()]
    ↓ POST /api/calls
[Backend: Create CallSession]
    ← Response: sessionId, callId
    ↓ POST /api/telephony/initiate
[Backend: Call Telnyx API]
    ← Response: Call queued
    ↓ Navigate to: /call/[leadId]/[sessionId]?name=...&phone=...
[ActiveCallView Component]
    ├→ WebSocket: ws:///.../ws/calls/{sessionId}
    └→ Waiting for call events from Telnyx
```

### 2. Active Call (Real-time Trading)
```
Telnyx Webhook Event (call.ringing)
    ↓
[Backend Webhook Handler]
    ├→ verify_webhook_signature()
    ├→ Update CallSession status
    ├→ WebSocket: Broadcast "status: ringing"
    └→ 
[Frontend ActiveCallView]
    ├→ Receives: {type: "status", value: "ringing"}
    └→ CallPanel: Update status badge
```

### 3. Transcript & AI Analysis
```
Telnyx Records Audio
    ↓ (triggered by webhook)
[Backend: Start STT & AI Processing]
    ├→ Sarvam AI: Convert audio to text
    └→ Claude AI: Analyze text for objections
        ↓ 
    WebSocket: Broadcast {
        type: "transcript",
        speaker: "lead",
        text: "What's your price?"
    }
    WebSocket: Broadcast {
        type: "insight",
        message: "Price objection detected",
        severity: "medium"
    }
        ↓
[Frontend Components Update]
    ├→ CallTranscript: Add new message
    └→ AIInsights: Add new insight with icon & color
```

### 4. Call End & Analysis
```
User clicks End Call
    ↓
[CallPanel.onEndCall('ended')]
    ↓ PATCH /api/calls/{sessionId}
[Backend: Update session.status = 'ended']
    ↓ POST /api/calls/{sessionId}/analyze
[Backend: Call analysis_service]
    ├→ Fetch full transcript
    ├→ Claude AI: analyze_call_transcript()
    │   └→ Get: outcome, sentiment, summary, keyTakeaways
    ├→ Claude AI: detect_objections_final()
    │   └→ Get: objectionsDetected[], severity[]
    ├→ Claude AI: generate_follow_up_message()
    │   └→ Get: SMS text for follow-up
    └→ Return: CallSummary object
        ↓
[Frontend: Display CallSummaryModal]
    ├→ Show outcome badge
    ├→ Display objections with severity
    ├→ Show next action recommendation
    └→ Provide follow-up options (SMS, schedule, recording)
```

## State Management

### ActiveCallView State
```typescript
{
  callState: 'idle' | 'dialing' | 'ringing' | 'connected' | 'ended',
  duration: number (seconds),
  isMicEnabled: boolean,
  isVolumeEnabled: boolean,
  transcript: TranscriptMessage[],
  insights: CallInsight[],
  isLoadingResponse: boolean
}
```

### LeadsTableClient State
```typescript
{
  selectedLead: Lead | null,
  showCallModal: boolean,
  openMenuId: string | null (for dropdown)
}
```

## API Request/Response Examples

### POST /api/calls
**Request:**
```json
{
  "leadId": "lead-123",
  "agentId": "agent-456",
  "didNumber": "+1-555-123-4567"
}
```

**Response:**
```json
{
  "sessionId": "session-789",
  "callId": "call-111",
  "status": "pending",
  "createdAt": "2026-01-12T10:30:00Z"
}
```

### POST /api/telephony/initiate
**Request:**
```json
{
  "sessionId": "session-789",
  "leadPhone": "(555) 555-1234",
  "didNumber": "+1-555-123-4567"
}
```

**Response:**
```json
{
  "callId": "call-111",
  "status": "queued",
  "connectedAt": null
}
```

### POST /api/calls/{sessionId}/analyze
**Request:** (empty body)

**Response:**
```json
{
  "sessionId": "session-789",
  "leadName": "John Doe",
  "duration": 245,
  "outcome": "objection",
  "sentiment": "neutral",
  "objectionsDetected": [
    "Price objection",
    "Timeline concerns"
  ],
  "keyTakeaways": [
    "Lead interested in property",
    "Budget constraints",
    "Wants Q1 2026 follow-up"
  ],
  "nextAction": "Send comparables, schedule Q1 follow-up",
  "summary": "Lead expressed interest...",
  "recordingUrl": "https://telnyx.com/recordings/123.mp3"
}
```

## Performance Metrics

### Page Load Times (Target)
- Leads page: < 2s
- Call modal open: < 500ms
- Active call page: < 1s
- Call summary modal: instant (pre-loaded during call)

### API Response Times (Target)
- POST /api/calls: < 500ms
- POST /api/telephony/initiate: < 1s (external API)
- POST /api/calls/.../analyze: < 5s (Claude AI processing)

### Real-time Updates (Target)
- Transcript messages: < 1s latency
- AI insights: < 2s from analysis
- WebSocket connection: < 500ms

## Security Considerations

1. **WebSocket Authentication**: Verify session token before streaming
2. **Webhook Signature**: ED25519 verification for Telnyx events
3. **PII Protection**: Mask sensitive data in logs
4. **rate Limiting**: Limit calls per user per hour
5. **CORS**: Restrict origins for API access
6. **Encryption**: TLS for all API/WebSocket connections

## Deployment Checklist

- [ ] Frontend builds without errors (`npm run build`)
- [ ] Backend starts with hot-reload (`python -m uvicorn app.main:app --reload`)
- [ ] Database migrations applied
- [ ] WebSocket server running
- [ ] Telnyx API credentials configured
- [ ] Claude/Sarvam API keys configured
- [ ] DID numbers registered
- [ ] Webhook URL registered with Telnyx
- [ ] SSL certificates installed
- [ ] Environment variables loaded
- [ ] Database backups configured
- [ ] Error logging configured
