/**
 * Centralized API client for Python FastAPI backend.
 *
 * Usage:
 *   import { api } from '@/lib/api'
 *   const leads = await api.get('/leads')
 *   const lead = await api.post('/leads', { name: 'John', phone: '9876543210' })
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async getToken(): Promise<string | null> {
    // Get token from NextAuth session or localStorage
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('closeiq_token')
      if (token) return token
    }
    return null
  }

  private async request<T>(
    method: string,
    path: string,
    body?: any,
    options?: { headers?: Record<string, string> }
  ): Promise<T> {
    const token = await this.getToken()
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    }

    const url = `${this.baseUrl}/api/v1${path}`

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!res.ok) {
      const error = await res.json().catch(() => ({ detail: res.statusText }))
      throw new Error(error.detail || error.error || `API error: ${res.status}`)
    }

    return res.json()
  }

  async get<T = any>(path: string): Promise<T> {
    return this.request<T>('GET', path)
  }

  async post<T = any>(path: string, body?: any): Promise<T> {
    return this.request<T>('POST', path, body)
  }

  async patch<T = any>(path: string, body?: any): Promise<T> {
    return this.request<T>('PATCH', path, body)
  }

  async delete<T = any>(path: string): Promise<T> {
    return this.request<T>('DELETE', path)
  }

  /**
   * Login and store token for subsequent API calls.
   */
  async login(email: string, password: string) {
    const data = await this.post<{
      access_token: string
      token_type: string
      user: { id: string; name: string; email: string; role: string; builderId: string }
    }>('/auth/login', { email, password })

    if (typeof window !== 'undefined') {
      localStorage.setItem('closeiq_token', data.access_token)
    }

    return data
  }

  /**
   * Get WebSocket URL for call events.
   */
  getCallEventsWsUrl(sessionId: string): string {
    const wsBase = this.baseUrl.replace('http://', 'ws://').replace('https://', 'wss://')
    return `${wsBase}/ws/call/${sessionId}`
  }
}

export const api = new ApiClient(API_BASE)
