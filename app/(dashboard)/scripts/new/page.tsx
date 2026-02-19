'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2 } from 'lucide-react'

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

      const res = await fetch('/api/scripts', {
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

  const inputClasses =
    'w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors'

  const labelClasses = 'block text-sm font-medium text-gray-700 mb-1.5'

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/scripts"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Scripts
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Add New Script</h1>
        <p className="text-sm text-gray-500 mt-1">
          Create a script to help agents handle calls effectively.
        </p>
      </div>

      {errors.form && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {errors.form}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Title */}
          <div>
            <label htmlFor="title" className={labelClasses}>
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="title"
              name="title"
              type="text"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Price Objection Handler"
              className={inputClasses}
            />
            {errors.title && (
              <p className="text-xs text-red-600 mt-1">{errors.title}</p>
            )}
          </div>

          {/* Type */}
          <div>
            <label htmlFor="type" className={labelClasses}>
              Script Type <span className="text-red-500">*</span>
            </label>
            <select
              id="type"
              name="type"
              value={form.type}
              onChange={handleChange}
              className={inputClasses}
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
            <label htmlFor="trigger" className={labelClasses}>
              Trigger Keywords
            </label>
            <input
              id="trigger"
              name="trigger"
              type="text"
              value={form.trigger}
              onChange={handleChange}
              placeholder="Comma-separated keywords, e.g. price, mehenga, costly"
              className={inputClasses}
            />
            <p className="text-xs text-gray-400 mt-1">
              Keywords that trigger this script during a call
            </p>
          </div>

          {/* Content Hindi */}
          <div className="md:col-span-2">
            <label htmlFor="contentHi" className={labelClasses}>
              Content (Hindi) <span className="text-red-500">*</span>
            </label>
            <textarea
              id="contentHi"
              name="contentHi"
              rows={4}
              value={form.contentHi}
              onChange={handleChange}
              placeholder="Hindi script content..."
              className={inputClasses}
            />
            {errors.contentHi && (
              <p className="text-xs text-red-600 mt-1">{errors.contentHi}</p>
            )}
          </div>

          {/* Content English */}
          <div className="md:col-span-2">
            <label htmlFor="contentEn" className={labelClasses}>
              Content (English)
            </label>
            <textarea
              id="contentEn"
              name="contentEn"
              rows={4}
              value={form.contentEn}
              onChange={handleChange}
              placeholder="English script content..."
              className={inputClasses}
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
                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-gray-700">
                Global script (available across all projects)
              </span>
            </label>
          </div>

          {/* Project (when not global) */}
          {!form.isGlobal && (
            <div className="md:col-span-2">
              <label htmlFor="projectId" className={labelClasses}>
                Project
              </label>
              <select
                id="projectId"
                name="projectId"
                value={form.projectId}
                onChange={handleChange}
                className={inputClasses}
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

        <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-gray-100">
          <Link
            href="/scripts"
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating...' : 'Create Script'}
          </button>
        </div>
      </form>
    </div>
  )
}
