"""Claude AI service — ported verbatim from lib/claude.ts"""

import json
import re

import anthropic

from app.config import get_settings

settings = get_settings()


def _client() -> anthropic.Anthropic:
    if not settings.ANTHROPIC_API_KEY:
        raise RuntimeError("ANTHROPIC_API_KEY is not configured")
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)


def _extract_json(text: str) -> dict:
    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        raise ValueError("Failed to parse AI response")
    return json.loads(match.group(0))


async def generate_call_brief(
    lead: dict,
    previous_calls: list[dict],
) -> dict:
    budget_str = ""
    if lead.get("budget"):
        budget_str = f"{lead['budget'] / 100000:.0f} Lakhs"
    else:
        budget_str = "Not specified"

    prev_count = len(previous_calls)
    last_outcome = previous_calls[0]["outcome"] if prev_count > 0 else ""
    last_objections = ", ".join(previous_calls[0].get("objectionsHit", [])) if prev_count > 0 and previous_calls[0].get("objectionsHit") else ""
    last_summary = previous_calls[0].get("aiSummary", "") if prev_count > 0 else ""

    prompt = f"""
You are an expert real estate sales coach. Generate a concise pre-call brief for a sales agent
who is about to call a potential buyer. Write in a mix of Hindi and English (Hinglish)
as Indian real estate agents commonly communicate.

LEAD PROFILE:
- Name: {lead['name']}
- Budget: \u20b9{budget_str}
- Config Interest: {lead.get('configPref') or 'Not specified'}
- Lead Source: {lead['source']}
- Lead Language: {lead.get('language', 'hi-IN')}
- Previous Call Count: {prev_count}
{f'- Last Call Outcome: {last_outcome}' if prev_count > 0 else ''}
{f'- Previous Objections: {last_objections}' if last_objections else ''}
{f'- Last Call Summary: {last_summary}' if last_summary else ''}

Generate a brief with EXACTLY 3 short bullet points:
1. Who this lead is and their key interest
2. What happened in previous calls (or "Fresh lead, first contact" if none)
3. The ONE thing to focus on in this call (specific action/angle to push)

Keep each point under 20 words. Be specific and actionable. Use natural Hinglish.
Format as JSON: {{ "points": ["...", "...", "..."], "suggestedOpener": "..." }}
"""

    message = _client().messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=500,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text if message.content[0].type == "text" else ""
    return _extract_json(text)


async def generate_objection_script(
    objection_type: str,
    lead_profile: dict,
    project_details: dict,
) -> dict:
    budget_str = f"{lead_profile['budget'] / 100000:.0f}" if lead_profile.get("budget") else "?"

    prompt = f"""
You are India's top real estate sales trainer. Generate 3 response options for handling
this specific objection from a potential buyer. The agent needs word-for-word scripts.

OBJECTION TYPE: {objection_type}
LEAD BUDGET: \u20b9{budget_str} Lakhs
LEAD CONFIG INTEREST: {lead_profile.get('configPref') or '2/3 BHK'}
PROJECT: {project_details['name']} in {project_details['location']}
RERA: {project_details.get('rera') or 'Registered'}
AMENITIES: {', '.join(project_details.get('amenities', []))}

Generate 3 different script responses (ranked: EMI angle, Value stacking, Competitor comparison):
Each script should be:
- Natural conversational Hindi/Hinglish (not formal)
- Under 50 words
- End with a question to re-engage the customer

Return JSON:
{{
  "scripts": [
    {{ "angle": "EMI Breakdown", "script": "...", "followupQuestion": "..." }},
    {{ "angle": "Value Stack", "script": "...", "followupQuestion": "..." }},
    {{ "angle": "Market Comparison", "script": "...", "followupQuestion": "..." }}
  ]
}}
"""

    message = _client().messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=800,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text if message.content[0].type == "text" else ""
    return _extract_json(text)


async def generate_call_summary(
    transcript: str,
    outcome: str,
    agent_notes: str,
) -> dict:
    prompt = f"""
You are a CRM assistant for a real estate sales team in India.
Analyze this call transcript and generate a structured summary.

TRANSCRIPT:
{transcript}

AGENT NOTES: {agent_notes}
CALL OUTCOME: {outcome}

Generate a structured summary as JSON:
{{
  "summary": "3-sentence summary of what happened in the call",
  "buyerSentiment": "HOT | WARM | COLD | LOST",
  "keyInsights": ["insight 1", "insight 2"],
  "objectionsRaised": ["objection1", "objection2"],
  "nextAction": "Specific next action with timeframe",
  "suggestedFollowUpMessage": "WhatsApp message to send in English (will be translated)"
}}
"""

    message = _client().messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=800,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text if message.content[0].type == "text" else ""
    return _extract_json(text)


async def draft_whatsapp_message(
    lead_name: str,
    call_summary: str,
    next_action: str,
) -> str:
    prompt = f"""
Draft a short, warm WhatsApp follow-up message from a real estate sales agent to {lead_name}.
Context: {call_summary}
Next step agreed: {next_action}

Requirements:
- Friendly, not pushy
- Under 60 words
- End with a soft call to action
- Do not use emojis excessively (max 2)
- Output ONLY the message text, nothing else
"""

    message = _client().messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=300,
        messages=[{"role": "user", "content": prompt}],
    )

    return message.content[0].text if message.content[0].type == "text" else ""
