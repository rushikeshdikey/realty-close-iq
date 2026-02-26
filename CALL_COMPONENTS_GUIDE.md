# Call Management UI Components Documentation

## Overview
Complete call management interface components for real estate sales agents, including call initiation, active call monitoring, transcripts, AI insights, and post-call analysis.

## Components

### 1. **CallPanel** (`components/call/CallPanel.tsx`)
Main call control interface visible during an active call.

**Features:**
- Real-time call status display (idle, dialing, ringing, connected, ended)
- Automatic duration timer
- Mic and volume controls
- End call button
- Lead information display

**Props:**
```typescript
interface CallPanelProps {
  leadName: string
  leadPhone: string
  agentName: string
  status: CallState
  durationSeconds?: number
  onMicToggle?: (enabled: boolean) => void
  onVolumeToggle?: (enabled: boolean) => void
  onEndCall?: () => void
  isMicEnabled?: boolean
  isVolumeEnabled?: boolean
}
```

**Usage:**
```tsx
<CallPanel
  leadName="John Doe"
  leadPhone="(555) 123-4567"
  agentName="AI Agent"
  status="connected"
  onEndCall={handleEndCall}
/>
```

---

### 2. **CallTranscript** (`components/call/CallTranscript.tsx`)
Displays real-time and historical call transcripts with speaker distinction.

**Features:**
- Real-time transcript scrolling
- Speaker identification (Agent vs Lead)
- Timestamps for each message
- Partial message support (for in-progress streaming)
- Auto-scroll to latest message

**Props:**
```typescript
interface CallTranscriptProps {
  messages: TranscriptMessage[]
  isLoading?: boolean
}

interface TranscriptMessage {
  id: string
  speaker: 'agent' | 'lead'
  text: string
  timestamp: Date
  isPartial?: boolean
}
```

**Usage:**
```tsx
<CallTranscript
  messages={transcriptMessages}
  isLoading={isWaitingForResponse}
/>
```

---

### 3. **AIInsights** (`components/call/AIInsights.tsx`)
Real-time AI analysis panel showing objections, sentiment, and action items.

**Features:**
- Real-time insight streaming
- Color-coded insight types (objection, sentiment, action item, milestone)
- Severity levels for objections
- Summary statistics
- Metadata display for insights

**Props:**
```typescript
interface AIInsightsProps {
  insights: CallInsight[]
  isLive?: boolean
}

interface CallInsight {
  type: 'objection' | 'sentiment' | 'action_item' | 'milestone'
  message: string
  timestamp: Date
  severity?: 'low' | 'medium' | 'high'
  metadata?: Record<string, any>
}
```

**Usage:**
```tsx
<AIInsights
  insights={aiInsights}
  isLive={callState === 'connected'}
/>
```

---

### 4. **ActiveCallView** (`components/call/ActiveCallView.tsx`)
Complete three-panel layout combining CallPanel, CallTranscript, and AIInsights.

**Features:**
- Responsive grid layout (mobile stacked, desktop 3-column)
- Manages call state and transcript
- Demo mode with simulated data
- WebSocket-ready for real-time updates

**Props:**
```typescript
interface ActiveCallViewProps {
  leadId: string
  leadName: string
  leadPhone: string
  agentName: string
  sessionId: string
  onEndCall: () => void
}
```

**Usage:**
```tsx
<ActiveCallView
  leadId="lead-123"
  leadName="John Doe"
  leadPhone="(555) 555-1234"
  agentName="AI Agent"
  sessionId="session-456"
  onEndCall={handleCallEnd}
/>
```

---

### 5. **CallSummaryModal** (`components/call/CallSummaryModal.tsx`)
Post-call analysis modal showing AI-generated insights and recommendations.

**Features:**
- Call outcome display
- Objections and key takeaways
- Sentiment analysis
- Next action recommendations
- Actions for follow-up (SMS, scheduling, recording playback)

**Props:**
```typescript
interface CallSummaryModalProps {
  summary: CallSummary
  onClose: () => void
  onScheduleFollowup?: () => void
  onSendSMS?: () => void
  onPlayRecording?: () => void
}

interface CallSummary {
  sessionId: string
  leadName: string
  leadPhone: string
  duration: number // in seconds
  outcome: 'completed' | 'scheduled' | 'objection' | 'no_answer' | 'voicemail'
  sentiment: 'positive' | 'neutral' | 'negative'
  objectionsDetected: string[]
  keyTakeaways: string[]
  nextAction: string
  summary: string
  recordingUrl?: string
  timestamp: Date
}
```

**Usage:**
```tsx
<CallSummaryModal
  summary={callSummary}
  onClose={closeModal}
  onScheduleFollowup={scheduleFollowup}
  onSendSMS={sendFollowupSMS}
/>
```

---

### 6. **CallInitiator** (`components/call/CallInitiator.tsx`)
Component for initiating calls with loading states and error handling.

**Features:**
- Call initiation with lead selection
- Status tracking
- Error display
- Session ID management

---

### 7. **QuickCallModal** (`components/call/QuickCallModal.tsx`)
Modal wrapper around CallInitiator for popup-style calling.

---

### 8. **CallActionButton** (`components/call/CallActionButton.tsx`)
Reusable call button for embedding in lead lists and tables.

**Variants:**
- `icon` - Small phone icon only
- `button` - Full button with label

**Sizes:**
- `sm` - Small
- `md` - Medium

---

### 9. **DialerPad** (`components/call/DialerPad.tsx`)
Phone keypad UI for direct dialing without a lead contact.

**Features:**
- Full phone keypad (0-9, *, #)
- Letter labels (ABC, DEF, etc.)
- Input validation (max 15 characters)
- Backspace and clear buttons
- Duration formatting

---

### 10. **CallHistory** (`components/call/CallHistory.tsx`)
Displays historical call records with status indicators.

**Features:**
- Call status badges
- Duration display
- Timestamps with relative time formatting
- Lead and agent information

---

## Integration Guide

### 1. Call Initiation (Leads Table)
The leads table now includes a call button for each lead:

```tsx
// In LeadsTableClient component
<button
  onClick={() => handleCallClick(lead)}
  title="Call lead"
  className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
>
  <Phone className="w-4 h-4 text-blue-600" />
</button>
```

### 2. Active Call Interface
Access via route: `/call/[leadId]/[sessionId]`

```tsx
// app/(dashboard)/call/[leadId]/[sessionId]/page.tsx
<ActiveCallView
  leadId={params.leadId}
  leadName={searchParams.name}
  leadPhone={searchParams.phone}
  agentName={searchParams.agent}
  sessionId={params.sessionId}
  onEndCall={handleEndCall}
/>
```

### 3. Route Parameters
When initiating a call, pass parameters via URL:
```
/call/lead-123/session-456?name=John%20Doe&phone=(555)555-1234&agent=AI%20Agent
```

---

## Backend API Integration

### Endpoints Used

**1. Create Call Session**
```
POST /api/calls
Body: { leadId, agentId, didNumber }
```

**2. Initiate Call**
```
POST /api/telephony/initiate
Body: { sessionId, leadPhone }
```

**3. End Call**
```
PATCH /api/calls/{sessionId}
Body: { status: 'ended', outcome, notes }
```

**4. Analyze Call**
```
POST /api/calls/{sessionId}/analyze
```

**5. Get Recording**
```
GET /api/calls/{sessionId}/recording
```

---

## Real-time Updates (WebSocket)

The components are designed to integrate with WebSocket for real-time updates:

```tsx
// In ActiveCallView or custom hook
useEffect(() => {
  const ws = new WebSocket(`ws://localhost:8000/ws/calls/${sessionId}`)
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data)
    
    if (data.type === 'transcript') {
      addTranscriptMessage(data.speaker, data.text)
    } else if (data.type === 'insight') {
      addInsight(data)
    }
  }
  
  return () => ws.close()
}, [sessionId])
```

---

## Styling

All components use **TailwindCSS** with a consistent design:
- Primary color: `indigo-600` / `blue-600`
- Accent colors for status (green, red, orange, yellow)
- Responsive design (mobile-first)
- Dark mode support ready

---

## Demo Mode

ActiveCallView includes a `setupDemoData()` function for testing. Uncomment in `useEffect` to enable simulated call flow:

```tsx
useEffect(() => {
  setupDemoData()
}, [setupDemoData])
```

This simulates:
1. Call dialing → ringing → connected
2. Incoming message from lead
3. AI milestone detection
4. Agent response
5. Lead objection detection
6. Price objection insight

---

## File Structure

```
components/call/
├── index.ts                    # Barrel export
├── CallPanel.tsx              # Call control interface
├── CallTranscript.tsx         # Transcript display
├── AIInsights.tsx             # Real-time insights
├── ActiveCallView.tsx         # Combined 3-panel view
├── CallSummaryModal.tsx       # Post-call analysis
├── CallInitiator.tsx          # Call initiation
├── QuickCallModal.tsx         # Modal wrapper
├── CallActionButton.tsx       # Embeddable button
├── DialerPad.tsx              # Phone keypad
└── CallHistory.tsx            # Call records

app/(dashboard)/
├── call/[leadId]/[sessionId]/page.tsx  # Active call page
├── dialer/page.tsx                      # Dialer page
├── leads/
│   ├── page.tsx                         # Leads list
│   └── leads-table-client.tsx           # Table with call buttons
```

---

## Next Steps

1. **WebSocket Integration**: Connect real-time updates
2. **Recording Playback**: Build audio player component
3. **SMS Composer**: Create SMS follow-up UI
4. **Follow-up Scheduler**: Calendar integration
5. **Call Quality Metrics**: Add call quality indicators
6. **Screen Sharing**: For property presentations during calls

---

## Testing

To test the call interface:

1. **Navigate to leads**: http://localhost:3000/leads
2. **Click phone icon** on any lead
3. **QuickCallModal** opens with CallInitiator
4. **Initiate call** → Call page opens at `/call/[leadId]/[sessionId]`
5. **End call** → CallSummaryModal displays with mock analysis

---

## API Contract Examples

### Request: Initiate Call
```bash
curl -X POST http://localhost:8000/api/telephony/initiate \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "session-123",
    "leadPhone": "+1-555-555-1234",
    "didNumber": "+1-555-123-4567"
  }'
```

### Response: Call Summary
```json
{
  "sessionId": "session-123",
  "leadName": "John Doe",
  "leadPhone": "(555) 555-1234",
  "duration": 245,
  "outcome": "objection",
  "sentiment": "neutral",
  "objectionsDetected": [
    "Price too high",
    "Timeline concerns"
  ],
  "keyTakeaways": [
    "Lead interested but budget constrained",
    "Prefers Q1 2026 follow-up"
  ],
  "nextAction": "Send property comparables and schedule Q1 call",
  "summary": "Lead expressed interest but has price objections...",
  "recordingUrl": "https://api.telnyx.com/recordings/123.mp3",
  "timestamp": "2026-01-12T10:30:00Z"
}
```

---

## Support

For issues or questions about the call components:

1. Check component TypeScript interfaces
2. Review demo data in `ActiveCallView`
3. Verify backend endpoints are running
4. Check WebSocket connection in browser DevTools
