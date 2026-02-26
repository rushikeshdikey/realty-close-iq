'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface ProjectOption {
  id: string
  name: string
}

export default function NewScriptPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [form, setForm] = useState({
    title: '',
    type: 'OPENER',
    trigger: '',
    contentHi: '',
    contentEn: '',
    projectId: '',
    isGlobal: true,
  })

  useEffect(() => {
    async function fetchProjects() {
      const res = await fetch('/api/projects')
      if (res.ok) {
        const data = await res.json()
        setProjects(data)
      }
    }
    fetchProjects()
  }, [])

  const scriptTypes = [
    { value: 'OPENER', label: 'Opener' },
    { value: 'DISCOVERY', label: 'Discovery' },
    { value: 'PITCH', label: 'Pitch' },
    { value: 'OBJECTION', label: 'Objection Handling' },
    { value: 'CLOSE', label: 'Close' },
    { value: 'FOLLOWUP', label: 'Follow-up' },
  ]

  function validate(): boolean {
    const newErrors: Record<string, string> = {}

    if (!form.title.trim()) {
      newErrors.title = 'Title is required'
    }
    if (!form.contentHi.trim() && !form.contentEn.trim()) {
      newErrors.contentHi = 'At least one language content is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const content: Record<string, string> = {}
      if (form.contentHi.trim()) content.hi = form.contentHi.trim()
      if (form.contentEn.trim()) content.en = form.contentEn.trim()

      const body: any = {
        title: form.title.trim(),
        type: form.type,
        content,
        isGlobal: form.isGlobal,
      }
      if (form.trigger.trim()) body.trigger = form.trigger.trim()
      if (form.projectId && !form.isGlobal) body.projectId = form.projectId

      const res = await fetch('/api/v1/scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to create script')
      }

      router.push('/scripts')
    } catch (err: any) {
      setErrors({ form: err.message })
    } finally {
      setLoading(false)
    }
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value, type } = e.target
    const newValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    setForm((prev) => ({ ...prev, [name]: newValue }))
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/scripts">
          <ArrowLeft className="w-4 h-4" />
          Back to Scripts
        </Link>
      </Button>

      <div>
        <h1 className="text-2xl font-bold text-foreground">Add New Script</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Create a script to help agents handle calls effectively.
        </p>
      </div>

      {errors.form && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {errors.form}
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Title */}
              <div>
                <Label htmlFor="title">
                  Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="title"
                  name="title"
                  type="text"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g. Price Objection Handler"
                />
                {errors.title && (
                  <p className="text-xs text-destructive mt-1">{errors.title}</p>
                )}
              </div>

              {/* Type */}
              <div>
                <Label htmlFor="type">
                  Script Type <span className="text-destructive">*</span>
                </Label>
                <select
                  id="type"
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  className={cn("h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none text-foreground")}
                >
                  {scriptTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Trigger Keywords */}
              <div className="md:col-span-2">
                <Label htmlFor="trigger">
                  Trigger Keywords
                </Label>
                <Input
                  id="trigger"
                  name="trigger"
                  type="text"
                  value={form.trigger}
                  onChange={handleChange}
                  placeholder="Comma-separated keywords, e.g. price, mehenga, costly"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Keywords that trigger this script during a call
                </p>
              </div>

              {/* Content Hindi */}
              <div className="md:col-span-2">
                <Label htmlFor="contentHi">
                  Content (Hindi) <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="contentHi"
                  name="contentHi"
                  rows={4}
                  value={form.contentHi}
                  onChange={handleChange}
                  placeholder="Hindi script content..."
                />
                {errors.contentHi && (
                  <p className="text-xs text-destructive mt-1">{errors.contentHi}</p>
                )}
              </div>

              {/* Content English */}
              <div className="md:col-span-2">
                <Label htmlFor="contentEn">
                  Content (English)
                </Label>
                <Textarea
                  id="contentEn"
                  name="contentEn"
                  rows={4}
                  value={form.contentEn}
                  onChange={handleChange}
                  placeholder="English script content..."
                />
              </div>

              {/* Global Toggle */}
              <div className="md:col-span-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    name="isGlobal"
                    checked={form.isGlobal}
                    onChange={handleChange}
                    className="w-4 h-4 text-primary border-input rounded focus:ring-ring"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Global script (available across all projects)
                  </span>
                </label>
              </div>

              {/* Project (when not global) */}
              {!form.isGlobal && (
                <div className="md:col-span-2">
                  <Label htmlFor="projectId">
                    Project
                  </Label>
                  <select
                    id="projectId"
                    name="projectId"
                    value={form.projectId}
                    onChange={handleChange}
                    className={cn("h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none text-foreground")}
                  >
                    <option value="">Select project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t">
              <Button variant="ghost" asChild>
                <Link href="/scripts">
                  Cancel
                </Link>
              </Button>
              <Button
                type="submit"
                disabled={loading}
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Creating...' : 'Create Script'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
