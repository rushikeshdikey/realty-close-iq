'use client'

import { useState, useRef, useCallback } from 'react'

interface UseSarvamSTTProps {
  onTranscript: (text: string) => void
  onLanguageDetected?: (language: string) => void
}

export function useSarvamSTT({ onTranscript, onLanguageDetected }: UseSarvamSTTProps) {
  const [isListening, setIsListening] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const start = useCallback(async () => {
    try {
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      streamRef.current = stream

      // Get STT token from server
      const tokenRes = await fetch('/api/sarvam/stt-token')
      const { apiKey } = await tokenRes.json()

      // Connect WebSocket
      const ws = new WebSocket('wss://api.sarvam.ai/speech-to-text/streaming')
      wsRef.current = ws

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            api_key: apiKey,
            model: 'saaras:v3',
            language_code: 'unknown',
            sample_rate: 16000,
          })
        )

        // Start recording
        const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
        mediaRecorderRef.current = mediaRecorder

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(event.data)
          }
        }

        mediaRecorder.start(250) // send chunks every 250ms
        setIsListening(true)
      }

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data)
        if (data.transcript) {
          onTranscript(data.transcript)
        }
        if (data.language_code && onLanguageDetected) {
          onLanguageDetected(data.language_code)
        }
      }

      ws.onerror = (error) => {
        console.error('Sarvam STT error:', error)
        stop()
      }

      ws.onclose = () => {
        setIsListening(false)
      }
    } catch (error) {
      console.error('Failed to start STT:', error)
    }
  }, [onTranscript, onLanguageDetected])

  const stop = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    if (wsRef.current) {
      wsRef.current.close()
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
    }
    setIsListening(false)
  }, [])

  return { isListening, start, stop }
}
