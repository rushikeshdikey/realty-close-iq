'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2 } from 'lucide-react'

interface SelectOption {
  id: string
  name: string
}

export default function NewLeadPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [projects, setProjects] = useState<SelectOption[]>([])
  const [agents, setAgents] = useState<SelectOption[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    source: 'OTHER',
    budget: '',
    configPref: '',
    language: 'hi-IN',
    notes: '',
    projectId: '',
    agentId: '',
  })

  useEffect(() => {
    async function fetchOptions() {
      const [projRes, agentRes] = await Promise.all([
        fetch('/api/projects'),
        fetch('/api/agents'),
      ])
      if (projRes.ok) {
        const data = await projRes.json()
        setProjects(data)
      }
      if (agentRes.ok) {
        const data = await agentRes.json()
        setAgents(data)
      }
    }
    fetchOptions()
  }, [])

  function validate(): boolean {
    const newErrors: Record<string, string> = {}

    if (!form.name.trim()) {
      newErrors.name = 'Name is required'
    }
    if (!form.phone.trim()) {
      newErrors.phone = 'Phone is required'
    } else if (!/^\d{10}$/.test(form.phone.trim())) {
      newErrors.phone = 'Enter a valid 10-digit phone number'
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = 'Enter a valid email address'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const body: any = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        source: form.source,
        language: form.language,
      }
      if (form.email) body.email = form.email.trim()
      if (form.budget) body.budget = parseFloat(form.budget)
      if (form.configPref) body.configPref = form.configPref.trim()
      if (form.notes) body.notes = form.notes.trim()
      if (form.projectId) body.projectId = form.projectId
      if (form.agentId) body.agentId = form.agentId

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to create lead')
      }

      router.push('/leads')
    } catch (err: any) {
      setErrors({ form: err.message })
    } finally {
      setLoading(false)
    }
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
  }

  const sources = [
    { value: 'MAGICBRICKS', label: 'MagicBricks' },
    { value: 'NINETYNINE', label: '99acres' },
    { value: 'HOUSING', label: 'Housing.com' },
    { value: 'WALKIN', label: 'Walk-in' },
    { value: 'REFERRAL', label: 'Referral' },
    { value: 'META', label: 'Meta Ads' },
    { value: 'OTHER', label: 'Other' },
  ]

  const languages = [
    { value: 'hi-IN', label: 'Hindi' },
    { value: 'en-IN', label: 'English' },
    { value: 'mr-IN', label: 'Marathi' },
    { value: 'gu-IN', label: 'Gujarati' },
    { value: 'ta-IN', label: 'Tamil' },
    { value: 'te-IN', label: 'Telugu' },
    { value: 'kn-IN', label: 'Kannada' },
  ]

  const inputClasses =
    'w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors'

  const labelClasses = 'block text-sm font-medium text-gray-700 mb-1.5'

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/leads"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Leads
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Add New Lead</h1>
        <p className="text-sm text-gray-500 mt-1">
          Enter the lead details below to add them to your pipeline.
        </p>
      </div>

      {errors.form && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {errors.form}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Name */}
          <div>
            <label htmlFor="name" className={labelClasses}>
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              placeholder="Full name"
              className={inputClasses}
            />
            {errors.name && (
              <p className="text-xs text-red-600 mt-1">{errors.name}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label htmlFor="phone" className={labelClasses}>
              Phone <span className="text-red-500">*</span>
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="10-digit number"
              className={inputClasses}
            />
            {errors.phone && (
              <p className="text-xs text-red-600 mt-1">{errors.phone}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className={labelClasses}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="email@example.com"
              className={inputClasses}
            />
            {errors.email && (
              <p className="text-xs text-red-600 mt-1">{errors.email}</p>
            )}
          </div>

          {/* Source */}
          <div>
            <label htmlFor="source" className={labelClasses}>
              Source
            </label>
            <select
              id="source"
              name="source"
              value={form.source}
              onChange={handleChange}
              className={inputClasses}
            >
              {sources.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Budget */}
          <div>
            <label htmlFor="budget" className={labelClasses}>
              Budget
            </label>
            <input
              id="budget"
              name="budget"
              type="number"
              value={form.budget}
              onChange={handleChange}
              placeholder="e.g. 5000000"
              className={inputClasses}
            />
          </div>

          {/* Config Preference */}
          <div>
            <label htmlFor="configPref" className={labelClasses}>
              Config Preference
            </label>
            <input
              id="configPref"
              name="configPref"
              type="text"
              value={form.configPref}
              onChange={handleChange}
              placeholder="e.g. 2BHK, 3BHK"
              className={inputClasses}
            />
          </div>

          {/* Language */}
          <div>
            <label htmlFor="language" className={labelClasses}>
              Language
            </label>
            <select
              id="language"
              name="language"
              value={form.language}
              onChange={handleChange}
              className={inputClasses}
            >
              {languages.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          {/* Project */}
          <div>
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

          {/* Agent */}
          <div className="md:col-span-2">
            <label htmlFor="agentId" className={labelClasses}>
              Assign Agent
            </label>
            <select
              id="agentId"
              name="agentId"
              value={form.agentId}
              onChange={handleChange}
              className={inputClasses}
            >
              <option value="">Select agent</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div className="md:col-span-2">
            <label htmlFor="notes" className={labelClasses}>
              Notes
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={form.notes}
              onChange={handleChange}
              placeholder="Any additional notes about this lead..."
              className={inputClasses}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-gray-100">
          <Link
            href="/leads"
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
            {loading ? 'Creating...' : 'Create Lead'}
          </button>
        </div>
      </form>
    </div>
  )
}
