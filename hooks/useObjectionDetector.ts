'use client'

import { useCallback, useRef } from 'react'
import { detectObjection } from '@/lib/objection-detector'

interface UseObjectionDetectorProps {
  onObjectionDetected: (objectionType: string) => void
  cooldownMs?: number
}

export function useObjectionDetector({
  onObjectionDetected,
  cooldownMs = 10000,
}: UseObjectionDetectorProps) {
  const lastDetectedRef = useRef<string | null>(null)
  const lastDetectedTimeRef = useRef<number>(0)

  const scanTranscript = useCallback(
    (transcript: string) => {
      const now = Date.now()
      const objection = detectObjection(transcript)

      if (objection) {
        // Don't re-trigger same objection within cooldown
        if (
          objection === lastDetectedRef.current &&
          now - lastDetectedTimeRef.current < cooldownMs
        ) {
          return null
        }

        lastDetectedRef.current = objection
        lastDetectedTimeRef.current = now
        onObjectionDetected(objection)
        return objection
      }

      return null
    },
    [onObjectionDetected, cooldownMs]
  )

  return { scanTranscript }
}
