'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Globe, Plus, Trash2, Copy, Check, Zap } from 'lucide-react'

interface PortalWebhook {
  id: string
  portalName: string
  webhookSecret: string
  projectId: string | null
  agentId: string | null
  autoCallEnabled: boolean
  autoCallDelaySeconds: number
  isActive: boolean
  leadsReceived: number
  createdAt: string
}

export default function IntegrationsPage() {
  const [webhooks, setWebhooks] = useState<PortalWebhook[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [newPortal, setNewPortal] = useState({ portalName: '99acres', autoCallEnabled: true, autoCallDelaySeconds: 30 })
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    fetchWebhooks()
  }, [])

  async function fetchWebhooks() {
    try {
      const res = await fetch('/api/portal-webhooks')
      if (res.ok) {
        const data = await res.json()
        setWebhooks(Array.isArray(data) ? data : [])
      }
    } catch { /* ignore */ }
    setLoading(false)
  }

  async function createWebhook() {
    try {
      const res = await fetch('/api/portal-webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPortal),
      })
      if (res.ok) {
        setShowAdd(false)
        fetchWebhooks()
      }
    } catch { /* ignore */ }
  }

  async function deleteWebhook(id: string) {
    if (!confirm('Delete this webhook?')) return
    try {
      await fetch(`/api/portal-webhooks/${id}`, { method: 'DELETE' })
      fetchWebhooks()
    } catch { /* ignore */ }
  }

  function getWebhookUrl(id: string) {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || ''
    return `${backendUrl}/api/v1/portal/webhook/${id}`
  }

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const portals = [
    { value: '99acres', label: '99acres' },
    { value: 'magicbricks', label: 'MagicBricks' },
    { value: 'housing', label: 'Housing.com' },
    { value: 'facebook', label: 'Facebook Lead Ads' },
    { value: 'justdial', label: 'JustDial' },
    { value: 'custom', label: 'Custom Webhook' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Portal Integrations</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Connect real estate portals to auto-ingest leads and trigger instant AI calls
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-1" />
          Add Portal
        </Button>
      </div>

      {/* Add Portal Form */}
      {showAdd && (
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-lg font-semibold">Add Portal Integration</h2>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div>
              <Label>Portal</Label>
              <select
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={newPortal.portalName}
                onChange={(e) => setNewPortal({ ...newPortal, portalName: e.target.value })}
              >
                {portals.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newPortal.autoCallEnabled}
                  onChange={(e) => setNewPortal({ ...newPortal, autoCallEnabled: e.target.checked })}
                  className="rounded"
                />
                <Label>Auto-call new leads</Label>
              </div>
              <div className="flex items-center gap-2">
                <Label>Delay (sec)</Label>
                <Input
                  type="number"
                  className="w-20"
                  value={newPortal.autoCallDelaySeconds}
                  onChange={(e) => setNewPortal({ ...newPortal, autoCallDelaySeconds: parseInt(e.target.value) || 30 })}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={createWebhook}>Create Webhook</Button>
              <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Webhook List */}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : webhooks.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Portal Integrations</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Connect 99acres, MagicBricks, Housing.com, or Facebook to auto-import leads
            </p>
            <Button onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Add Your First Portal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {webhooks.map((wh) => (
            <Card key={wh.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-semibold">{wh.portalName}</h3>
                      <Badge className={wh.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}>
                        {wh.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      {wh.autoCallEnabled && (
                        <Badge className="bg-purple-100 text-purple-700">
                          <Zap className="w-3 h-3 mr-1" />
                          Auto-call ({wh.autoCallDelaySeconds}s)
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Webhook URL:</span>
                        <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                          {getWebhookUrl(wh.id)}
                        </code>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => copyToClipboard(getWebhookUrl(wh.id), `url-${wh.id}`)}
                        >
                          {copied === `url-${wh.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Secret:</span>
                        <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                          {wh.webhookSecret}
                        </code>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => copyToClipboard(wh.webhookSecret, `secret-${wh.id}`)}
                        >
                          {copied === `secret-${wh.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Header:</span>
                        <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                          X-Webhook-Secret: {wh.webhookSecret}
                        </code>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {wh.leadsReceived} leads received · Created {new Date(wh.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-700"
                    onClick={() => deleteWebhook(wh.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
