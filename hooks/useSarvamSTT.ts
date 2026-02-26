'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

interface UseSarvamSTTProps {
  languageCode: string
  onTranscript: (text: string, isFinal: boolean) => void
  onLanguageDetected?: (language: string) => void
  onError?: (error: string) => void
  maxReconnectAttempts?: number
}

interface UseSarvamSTTReturn {
  isListening: boolean
  error: string | null
  start: () => Promise<void>
  stop: () => void
}

function float32ToInt16(float32Array: Float32Array): Int16Array {
  const int16 = new Int16Array(float32Array.length)
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]))
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return int16
}

function downsample(buffer: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return buffer
  const ratio = fromRate / toRate
  const newLength = Math.round(buffer.length / ratio)
  const result = new Float32Array(newLength)
  for (let i = 0; i < newLength; i++) {
    const index = i * ratio
    const low = Math.floor(index)
    const high = Math.min(low + 1, buffer.length - 1)
    const frac = index - low
    result[i] = buffer[low] * (1 - frac) + buffer[high] * frac
  }
  return result
}

// Create a minimal WAV header for raw PCM data
function createWavHeader(dataLength: number, sampleRate: number): ArrayBuffer {
  const header = new ArrayBuffer(44)
  const view = new DataView(header)

  // RIFF chunk
  view.setUint32(0, 0x52494646, false) // "RIFF"
  view.setUint32(4, 36 + dataLength, true) // file size - 8
  view.setUint32(8, 0x57415645, false) // "WAVE"

  // fmt sub-chunk
  view.setUint32(12, 0x666d7420, false) // "fmt "
  view.setUint32(16, 16, true) // sub-chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true) // sample rate
  view.setUint32(28, sampleRate * 2, true) // byte rate (16-bit mono)
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample

  // data sub-chunk
  view.setUint32(36, 0x64617461, false) // "data"
  view.setUint32(40, dataLength, true) // data size

  return header
}

function arrayBufferToBase64(buffer: ArrayBufferLike): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export function useSarvamSTT({
  languageCode,
  onTranscript,
  onLanguageDetected,
  onError,
  maxReconnectAttempts = 3,
}: UseSarvamSTTProps): UseSarvamSTTReturn {
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const intentionalStopRef = useRef(false)
  const reconnectAttemptsRef = useRef(0)
  const apiKeyRef = useRef<string>('')
  const sendIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const audioBufferRef = useRef<Float32Array[]>([])
  const isListeningRef = useRef(false)

  const cleanup = useCallback(() => {
    if (sendIntervalRef.current) {
      clearInterval(sendIntervalRef.current)
      sendIntervalRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    audioBufferRef.current = []
  }, [])

  const connectWebSocket = useCallback(
    (apiKey: string) => {
      return new Promise<WebSocket>((resolve, reject) => {
        // Build WebSocket URL with config as query params
        const params = new URLSearchParams({
          'language-code': languageCode || 'hi-IN',
          'model': 'saaras:v3',
          'high_vad_sensitivity': 'true',
          'vad_signals': 'true',
        })
        const wsUrl = `wss://api.sarvam.ai/speech-to-text/ws?${params.toString()}`
        console.log('[STT] Connecting to:', wsUrl)
        // Auth via WebSocket subprotocol header
        const ws = new WebSocket(wsUrl, [`api-subscription-key.${apiKey}`])
        wsRef.current = ws

        ws.onopen = () => {
          console.log('[STT] WebSocket connected successfully')
          reconnectAttemptsRef.current = 0
          resolve(ws)
        }

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data)
            console.log('[STT] Received:', JSON.stringify(msg).slice(0, 300))

            // Sarvam wraps responses in { type: "data", data: { transcript, language_code } }
            if (msg.type === 'data' && msg.data?.transcript) {
              console.log('[STT] Transcript:', msg.data.transcript)
              onTranscript(msg.data.transcript, true)
              if (msg.data.language_code && onLanguageDetected) {
                onLanguageDetected(msg.data.language_code)
              }
            }
            // Also handle flat format just in case
            else if (msg.transcript) {
              console.log('[STT] Transcript (flat):', msg.transcript)
              onTranscript(msg.transcript, true)
              if (msg.language_code && onLanguageDetected) {
                onLanguageDetected(msg.language_code)
              }
            }
            // Log errors from server
            else if (msg.type === 'error') {
              console.error('[STT] Server error:', msg.message || msg)
              setError(msg.message || 'STT server error')
              onError?.(msg.message || 'STT server error')
            }
            // Log VAD events
            else if (msg.type === 'events') {
              console.log('[STT] VAD event:', msg.data?.signal_type)
            }
          } catch {
            console.log('[STT] Non-JSON message:', event.data)
          }
        }

        ws.onerror = (ev) => {
          console.error('[STT] WebSocket error:', ev)
          const errMsg = 'WebSocket connection error'
          setError(errMsg)
          onError?.(errMsg)
          reject(new Error(errMsg))
        }

        ws.onclose = (ev) => {
          console.log(`[STT] WebSocket closed: code=${ev.code} reason="${ev.reason}" wasClean=${ev.wasClean}`)
          if (!intentionalStopRef.current && isListeningRef.current) {
            if (reconnectAttemptsRef.current < maxReconnectAttempts) {
              reconnectAttemptsRef.current++
              const delay = Math.pow(2, reconnectAttemptsRef.current) * 1000
              setTimeout(() => {
                if (isListeningRef.current && !intentionalStopRef.current) {
                  connectWebSocket(apiKey).catch(() => {})
                }
              }, delay)
            } else {
              const errMsg = 'STT connection lost. Using manual input.'
              setError(errMsg)
              onError?.(errMsg)
              setIsListening(false)
              isListeningRef.current = false
            }
          }
        }
      })
    },
    [languageCode, onTranscript, onLanguageDetected, onError, maxReconnectAttempts]
  )

  const start = useCallback(async () => {
    intentionalStopRef.current = false
    reconnectAttemptsRef.current = 0
    setError(null)

    try {
      // Get mic access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      streamRef.current = stream

      // Get API key
      const tokenRes = await fetch('/api/sarvam/stt-token')
      if (!tokenRes.ok) {
        const errData = await tokenRes.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to get STT token')
      }
      const { apiKey } = await tokenRes.json()
      if (!apiKey) throw new Error('SARVAM_API_KEY not configured')
      apiKeyRef.current = apiKey

      // Connect WebSocket
      const ws = await connectWebSocket(apiKey)

      // Set up audio capture with AudioContext
      const audioContext = new AudioContext()
      audioContextRef.current = audioContext
      const actualSampleRate = audioContext.sampleRate

      const source = audioContext.createMediaStreamSource(stream)
      sourceRef.current = source

      // ScriptProcessorNode with 8192 buffer for ~500ms chunks at 16kHz
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      let audioProcessCount = 0
      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0)
        audioBufferRef.current.push(new Float32Array(inputData))
        audioProcessCount++
        if (audioProcessCount === 1) {
          // Log first chunk to verify mic is working
          const maxVal = Math.max(...Array.from(inputData).map(Math.abs))
          console.log(`[STT] First audio chunk captured. Samples: ${inputData.length}, Peak amplitude: ${maxVal.toFixed(4)}, Sample rate: ${actualSampleRate}`)
        }
      }

      source.connect(processor)
      processor.connect(audioContext.destination)

      // Send audio chunks every 250ms as base64-encoded raw PCM in JSON
      let chunkCount = 0
      sendIntervalRef.current = setInterval(() => {
        if (
          audioBufferRef.current.length === 0 ||
          !ws ||
          ws.readyState !== WebSocket.OPEN
        ) {
          return
        }

        // Concatenate buffered chunks
        const totalLength = audioBufferRef.current.reduce((sum, buf) => sum + buf.length, 0)
        const combined = new Float32Array(totalLength)
        let offset = 0
        for (const buf of audioBufferRef.current) {
          combined.set(buf, offset)
          offset += buf.length
        }
        audioBufferRef.current = []

        // Downsample to 16kHz if needed
        const downsampled = downsample(combined, actualSampleRate, 16000)

        // Convert to int16 PCM
        const int16 = float32ToInt16(downsampled)
        const pcmBytes = new Uint8Array(int16.buffer)

        // Base64 encode raw PCM bytes (no WAV header — matching Sarvam Python example)
        const base64Audio = arrayBufferToBase64(pcmBytes.buffer)

        chunkCount++
        if (chunkCount <= 5 || chunkCount % 20 === 0) {
          console.log(`[STT] Sending chunk #${chunkCount}: ${pcmBytes.length} bytes, base64 length: ${base64Audio.length}`)
        }

        ws.send(
          JSON.stringify({
            audio: {
              data: base64Audio,
              encoding: 'audio/wav',
              sample_rate: 16000,
            },
          })
        )
      }, 250)

      setIsListening(true)
      isListeningRef.current = true
    } catch (err: any) {
      const errMsg =
        err.name === 'NotAllowedError'
          ? 'Microphone permission denied'
          : err.message || 'Failed to start microphone'
      setError(errMsg)
      onError?.(errMsg)
      cleanup()
    }
  }, [connectWebSocket, cleanup, onError])

  const stop = useCallback(() => {
    intentionalStopRef.current = true
    isListeningRef.current = false
    setIsListening(false)
    cleanup()
  }, [cleanup])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      intentionalStopRef.current = true
      isListeningRef.current = false
      cleanup()
    }
  }, [cleanup])

  return { isListening, error, start, stop }
}
