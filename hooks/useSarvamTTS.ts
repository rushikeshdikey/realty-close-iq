'use client'

import { useState, useRef, useCallback } from 'react'

interface UseSarvamTTSReturn {
  isPlaying: boolean
  play: (text: string, language: string) => Promise<void>
  stop: () => void
}

export function useSarvamTTS(): UseSarvamTTSReturn {
  const [isPlaying, setIsPlaying] = useState(false)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)

  const stop = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop()
      } catch {
        // Already stopped
      }
      sourceNodeRef.current = null
    }
    setIsPlaying(false)
  }, [])

  const play = useCallback(
    async (text: string, language: string) => {
      // Stop any current playback
      stop()

      try {
        setIsPlaying(true)

        const res = await fetch('/api/sarvam/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language }),
        })

        if (!res.ok) {
          throw new Error('TTS request failed')
        }

        const { audio: base64Audio } = await res.json()

        // Decode base64 to ArrayBuffer
        const binaryString = atob(base64Audio)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        // Create AudioContext and decode
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
          audioContextRef.current = new AudioContext()
        }
        const audioContext = audioContextRef.current

        // Resume context if suspended (browser autoplay policy)
        if (audioContext.state === 'suspended') {
          await audioContext.resume()
        }

        const audioBuffer = await audioContext.decodeAudioData(bytes.buffer)

        // Play the audio
        const source = audioContext.createBufferSource()
        source.buffer = audioBuffer
        source.connect(audioContext.destination)
        sourceNodeRef.current = source

        source.onended = () => {
          sourceNodeRef.current = null
          setIsPlaying(false)
        }

        source.start()
      } catch (err) {
        console.error('TTS playback failed:', err)
        setIsPlaying(false)
      }
    },
    [stop]
  )

  return { isPlaying, play, stop }
}
