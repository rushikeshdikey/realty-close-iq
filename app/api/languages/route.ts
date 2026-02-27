import { NextResponse } from 'next/server'

const SUPPORTED_LANGUAGES = [
  { code: 'hi-IN', name: 'Hindi', greeting: 'Namaste' },
  { code: 'en-IN', name: 'English (India)', greeting: 'Hello' },
  { code: 'mr-IN', name: 'Marathi', greeting: 'Namaskar' },
  { code: 'ta-IN', name: 'Tamil', greeting: 'Vanakkam' },
  { code: 'te-IN', name: 'Telugu', greeting: 'Namaskaram' },
  { code: 'kn-IN', name: 'Kannada', greeting: 'Namaskara' },
  { code: 'gu-IN', name: 'Gujarati', greeting: 'Kem cho' },
]

export async function GET() {
  return NextResponse.json(SUPPORTED_LANGUAGES)
}
