"""Call analysis service — transcript analysis, objection detection, sentiment analysis."""

import json
import re
from app.services.claude_service import _client, _extract_json


async def analyze_call_transcript(
    transcript: str,
    lead_name: str,
    objections_hit: list[str] = None,
) -> dict:
    """Analyze call transcript for objections, sentiment, and outcome."""
    objections_hit = objections_hit or []
    
    client = _client()
    
    prompt = f"""
Analyze this sales call transcript and provide insights:

TRANSCRIPT:
{transcript}

LEAD NAME: {lead_name}

Provide a JSON response with:
{{
    "outcome": "CONNECTED" | "NOT_REACHABLE" | "REJECTED" | "CALLBACK_REQUESTED" | "SITE_VISIT_FIXED" | "WRONG_NUMBER",
    "sentiment": "positive" | "neutral" | "negative",
    "objectionsHit": ["objection1", "objection2"],
    "keyTakeaways": ["point1", "point2"],
    "nextAction": "follow up recommendation",
    "summary": "2-3 sentence summary"
}}

Be concise and actionable.
"""
    
    response = client.messages.create(
        model="claude-3-5-sonnet-20241022",
        max_tokens=500,
        messages=[{"role": "user", "content": prompt}],
    )
    
    return _extract_json(response.content[0].text)


async def detect_objections_real_time(
    transcript_chunk: str,
) -> list[str]:
    """Detect objections from a transcript chunk (for real-time analysis)."""
    client = _client()
    
    common_objections = [
        "Price",
        "Timing",
        "Competitor",
        "Quality concern",
        "Lack of interest",
        "Need to think",
        "Wrong property type",
        "Wrong location",
    ]
    
    prompt = f"""
Identify which objections are present in this call snippet:

SNIPPET:
{transcript_chunk}

OBJECTIONS TO DETECT:
{chr(10).join('- ' + o for o in common_objections)}

Return ONLY a JSON array of matching objections from the list above:
["Objection1", "Objection2"]

If no objections found, return: []
"""
    
    response = client.messages.create(
        model="claude-3-5-sonnet-20241022",
        max_tokens=200,
        messages=[{"role": "user", "content": prompt}],
    )
    
    content = response.content[0].text
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        # Extract JSON from response
        match = re.search(r'\[.*\]', content)
        if match:
            return json.loads(match.group())
        return []


async def generate_follow_up_message(
    call_summary: str,
    lead_name: str,
    objections: list[str] = None,
) -> str:
    """Generate a personalized follow-up message for the lead."""
    objections = objections or []
    
    client = _client()
    
    prompt = f"""
Generate a brief, personalized follow-up text message for a real estate lead.

LEAD NAME: {lead_name}
CALL SUMMARY: {call_summary}
OBJECTIONS MENTIONED: {', '.join(objections) if objections else 'None'}

Guidelines:
- Keep it under 160 characters (SMS length)
- Be friendly and professional
- Address the main objection if applicable
- Include a clear next step or callback

Message:
"""
    
    response = client.messages.create(
        model="claude-3-5-sonnet-20241022",
        max_tokens=200,
        messages=[{"role": "user", "content": prompt}],
    )
    
    return response.content[0].text.strip()
