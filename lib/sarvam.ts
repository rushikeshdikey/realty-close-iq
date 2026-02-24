const SARVAM_BASE_URL = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai'

function getApiKey(): string {
  const key = process.env.SARVAM_API_KEY
  if (!key) throw new Error('SARVAM_API_KEY is not configured in .env.local')
  return key
}

export async function textToSpeech(text: string, language: string, speaker: string = 'priya') {
  const response = await fetch(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: 'POST',
    headers: {
      'api-subscription-key': getApiKey(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      inputs: [text],
      target_language_code: language,
      model: 'bulbul:v3',
      speaker,
      pace: 1.0,
      enable_preprocessing: true,
    }),
  })

  if (!response.ok) {
    throw new Error(`Sarvam TTS failed: ${response.statusText}`)
  }

  const data = await response.json()
  return data.audios[0] as string // base64 audio
}

export async function translateText(
  text: string,
  sourceLanguage: string,
  targetLanguage: string
) {
  const response = await fetch(`${SARVAM_BASE_URL}/translate`, {
    method: 'POST',
    headers: {
      'api-subscription-key': getApiKey(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: text,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      model: 'sarvam-translate',
    }),
  })

  if (!response.ok) {
    throw new Error(`Sarvam translate failed: ${response.statusText}`)
  }

  const data = await response.json()
  return data.translated_text as string
}

// STT WebSocket connection helper (used client-side)
export function getSarvamSTTConfig() {
  return {
    url: 'wss://api.sarvam.ai/speech-to-text/streaming',
    model: 'saaras:v3',
    sampleRate: 16000,
  }
}
