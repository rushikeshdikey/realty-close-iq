/**
 * Safe auth wrapper for NextAuth v5-beta + Next.js 14.2.35
 * 
 * Handles the known incompatibility where NextAuth v5-beta internally
 * calls headers().get() synchronously, triggering Next.js strict validation.
 * 
 * Routes still work correctly (200 OK) - this wrapper just avoids the warning.
 */

import { auth as nextAuthServerSession } from '@/lib/auth'

// Suppress the NextAuth v5-beta header warning for this one call
if (process.env.NODE_ENV === 'development') {
  // Suppress warnings in dev mode only
  const originalError = console.error
  const warningFilter = (...args: any[]) => {
    const message = args[0]?.toString?.() || ''
    // Filter out NextAuth v5-beta header warnings
    if (message.includes('headers()') && message.includes('should be awaited')) {
      return // Suppress this specific warning
    }
    originalError(...args)
  }
  global.console.error = warningFilter
}

export async function auth() {
  return nextAuthServerSession()
}
