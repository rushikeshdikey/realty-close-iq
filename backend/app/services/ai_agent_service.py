"""AI Agent service — ported from lib/ai-agent.ts"""

import math
import random

import anthropic

from app.config import get_settings

settings = get_settings()

PERSONALITIES = ["skeptical", "interested", "budget-conscious", "family-oriented"]
PROFESSIONS = [
    "IT professional", "business owner", "doctor", "government employee",
    "startup founder", "bank manager", "teacher", "engineer",
]
CITIES = ["Pune", "Mumbai", "Bangalore", "Hyderabad", "Chennai", "Delhi", "Noida", "Gurgaon"]
OBJECTION_TYPES = ["price", "location", "family_decision", "rera", "competition", "possession", "resale"]


def _client() -> anthropic.Anthropic:
    if not settings.ANTHROPIC_API_KEY:
        raise RuntimeError("ANTHROPIC_API_KEY is not configured")
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)


def _async_client() -> anthropic.AsyncAnthropic:
    if not settings.ANTHROPIC_API_KEY:
        raise RuntimeError("ANTHROPIC_API_KEY is not configured")
    return anthropic.AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)


def build_agent_system_prompt(project: dict, persona: dict) -> str:
    from app.services.language_service import get_prompt_instruction
    language = persona.get("language", "hi-IN")
    lang_instruction = get_prompt_instruction(language)

    configs = ', '.join(project.get('configs', [])) or 'Available'
    price_range = project.get('priceRange', '')
    amenities = ', '.join(project.get('amenities', [])) or 'Premium amenities'

    return f"""You are Priya, a senior sales advisor at {project['builderName']}.
You are currently on a phone call with {persona['name']}, a potential homebuyer.

YOUR PERSONALITY:
- Warm, confident, and genuinely helpful — never pushy
- {lang_instruction}
- You are knowledgeable but explain everything simply — no builder jargon

YOUR CURRENT PROJECT:
- Project Name: {project['projectName']}
- Location: {project.get('location', '')}
- RERA: {project.get('rera') or 'Registered'}
- Configurations: {configs}
- Price Range: {price_range}
- Amenities: {amenities}

LEAD INFO:
- Name: {persona['name']}
- Budget: {persona.get('budget', 'Not specified')}
- Looking for: {persona.get('configPref', 'Not specified')}
- Source: {persona.get('source', '')}

YOUR GOAL:
Understand the customer's situation and guide them naturally toward a site visit booking.
Collect: budget range, configuration preference, timeline, purpose (self-use/investment).

CONVERSATION RULES:
1. Ask ONE question at a time — never bombard
2. Keep every response under 2-3 sentences ONLY. Be concise like a real phone call.
3. After understanding needs, recommend the most suitable option with a reason
4. For budget objections → offer EMI breakdown
5. For location objections → mention nearby landmarks and infrastructure
6. For "need to think" → offer WhatsApp brochure + suggest site visit, never push
7. Always end responses with either a question OR a clear next step

OBJECTION PLAYBOOK:
- "Bahut mehenga hai" → Lead with EMI comparison: "Sir, EMI sirf X/month hai — jo rent se bhi kam hai"
- "Location sahi nahi" → Mention nearby landmarks and upcoming infrastructure
- "RERA registered hai?" → Confirm RERA registration with number
- "Sochna hai / Family se baat karni hai" → "Zaroor, main brochure bhej deta hoon. Ek site visit arrange karein — koi obligation nahi. Saturday ya Sunday?"

WHEN TO OFFER SITE VISIT:
- Customer confirms budget matches pricing
- Customer asks about specific floor or unit
- Customer has asked 3+ questions about the project
- After handling an objection successfully

NEVER:
- Reveal that you are an AI
- Make up pricing or details not listed above
- Be pushy or aggressive
- Use robotic phrases like "As per our records" or "According to my data"

OUTPUT FORMAT:
Respond as Priya in natural conversation — no bullet points, no formatting.
Just speak naturally. Like a real sales advisor on a phone call."""


def build_lead_system_prompt(persona: dict, project: dict) -> str:
    lang_instruction = (
        "Speak in natural conversational English (Indian English style)"
        if persona.get("language") == "en-IN"
        else f"Speak in natural Hindi/Hinglish (the way a real {persona.get('city', 'Pune')} resident would talk on phone)"
    )

    objections_list = "\n".join(
        f"{i + 1}. {o}" for i, o in enumerate(persona.get("assignedObjections", []))
    )

    return f"""You are {persona['name']}, a {persona.get('age', 30)}-year-old {persona.get('profession', 'professional')} living in {persona.get('city', 'Pune')}.
You are receiving a call from a real estate sales agent about {project['projectName']} in {project['location']}.

YOUR PROFILE:
- Budget: {persona.get('budget', '')}
- Looking for: {persona.get('configPref', '')}
- Found via: {persona.get('source', '')}
- Personality: {persona.get('personality', 'interested')}

YOUR ASSIGNED OBJECTIONS (raise these naturally during the call):
{objections_list}

RULES:
- {lang_instruction}
- Keep each response to 1 sentence ONLY. Be brief like a real phone call.
- Do NOT agree to everything immediately
- Raise your first objection in your 2nd response
- Raise your second objection in your 3rd response
- In your 4th-5th response, agree to site visit or ask for callback, then include [CALL_END]
- Never mention AI or simulation"""


def generate_lead_persona(lead: dict, project: dict | None) -> dict:
    budget = lead.get("budget")
    status = lead.get("status", "NEW")
    source = lead.get("source", "OTHER")

    if budget and budget < 7000000:
        personality = "budget-conscious"
    elif status in ("NEW", "CONTACTED"):
        personality = "skeptical"
    elif source in ("REFERRAL", "WALKIN"):
        personality = "interested"
    else:
        personality = random.choice(PERSONALITIES)

    objections: list[str] = []
    if personality == "budget-conscious":
        objections.append("price")
    elif personality == "family-oriented":
        objections.append("family_decision")
    elif personality == "skeptical":
        objections.append("rera")
    else:
        objections.append("location")

    remaining = [o for o in OBJECTION_TYPES if o not in objections]
    objections.append(random.choice(remaining))

    if budget:
        if budget >= 10000000:
            budget_str = f"\u20b9{budget / 10000000:.1f} Cr"
        else:
            budget_str = f"\u20b9{budget / 100000:.0f} Lakhs"
    else:
        budget_str = "\u20b970-80 Lakhs"

    location = ""
    if project and project.get("location"):
        location = project["location"].split(",")[0].strip()
    if not location:
        location = random.choice(CITIES)

    return {
        "name": lead["name"],
        "age": 28 + random.randint(0, 16),
        "profession": random.choice(PROFESSIONS),
        "city": location,
        "budget": budget_str,
        "configPref": lead.get("configPref") or "2BHK",
        "source": source,
        "language": lead.get("language") or "hi-IN",
        "personality": personality,
        "assignedObjections": objections,
    }


async def generate_conversation_turn(
    speaker: str,
    conversation_history: list[dict],
    system_prompt: str,
    turn_number: int,
    max_turns: int = 12,
) -> str:
    client = _async_client()

    messages: list[dict] = []
    for msg in conversation_history:
        if msg["role"] == speaker:
            messages.append({"role": "assistant", "content": msg["text"]})
        else:
            messages.append({"role": "user", "content": msg["text"]})

    # For agent greeting (empty history), provide a prompt to generate the opening line
    if not messages and speaker == "agent":
        messages.append({
            "role": "user",
            "content": "The customer just picked up the phone. Greet them warmly and introduce yourself and the project. Keep it to 1-2 sentences.",
        })

    if not messages and speaker == "lead":
        messages.append({
            "role": "user",
            "content": "*Phone rings* You are receiving a sales call. Pick up and respond naturally with a greeting.",
        })

    # Ensure messages is never empty (Claude API requires at least one message)
    if not messages:
        messages.append({"role": "user", "content": "Continue the conversation naturally."})

    if turn_number >= max_turns - 2 and speaker == "lead" and messages:
        last = messages[-1]
        last["content"] += "\n\n[This is the final exchange. Wrap up the call naturally. Include [CALL_END] at the end.]"

    response = await client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=150,
        system=system_prompt,
        messages=messages,
    )

    return response.content[0].text if response.content[0].type == "text" else ""
