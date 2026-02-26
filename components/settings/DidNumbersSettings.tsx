'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Loader2, Phone, Plus, Search, Trash2 } from 'lucide-react'

interface DidNumber {
  id: string
  phoneNumber: string
  provider: string
  isActive: boolean
  createdAt: string
  assignedAgent?: {
    id: string
    name: string
    email: string
  } | null
}

interface AgentOption {
  id: string
  name: string
  email: string
}

const E164_REGEX = /^\+[1-9]\d{7,14}$/

export default function DidNumbersSettings() {
  const [didNumbers, setDidNumbers] = useState<DidNumber[]>([])
  const [agents, setAgents] = useState<AgentOption[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [updatingIds, setUpdatingIds] = useState<string[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [provider, setProvider] = useState('telnyx')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all')

  const inputClasses =
    'w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors'

  async function loadSettingsData() {
    setLoading(true)
    setError('')

    try {
      const didRes = await fetch('/api/settings/did-numbers')
      const didData = await didRes.json().catch(() => ({}))

      if (!didRes.ok) {
        throw new Error(didData.error || 'Failed to load DID numbers')
      }

      setDidNumbers(Array.isArray(didData) ? didData : [])

      const agentsRes = await fetch('/api/agents')
      const agentsData = await agentsRes.json().catch(() => ({}))

      if (agentsRes.ok && Array.isArray(agentsData)) {
        setAgents(agentsData)
      } else {
        setAgents([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DID numbers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSettingsData()
  }, [])

  const filteredDidNumbers = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return didNumbers.filter((did) => {
      if (statusFilter === 'active' && !did.isActive) return false
      if (statusFilter === 'inactive' && did.isActive) return false

      if (assignmentFilter === 'assigned' && !did.assignedAgent) return false
      if (assignmentFilter === 'unassigned' && did.assignedAgent) return false

      if (!normalizedSearch) return true

      const searchableText = [
        did.phoneNumber,
        did.provider,
        did.assignedAgent?.name || '',
        did.assignedAgent?.email || '',
      ]
        .join(' ')
        .toLowerCase()

      return searchableText.includes(normalizedSearch)
    })
  }, [didNumbers, searchTerm, statusFilter, assignmentFilter])

  function setDidUpdating(didId: string, updating: boolean) {
    setUpdatingIds((prev) => {
      if (updating) {
        if (prev.includes(didId)) return prev
        return [...prev, didId]
      }
      return prev.filter((id) => id !== didId)
    })
  }

  function isDidUpdating(didId: string) {
    return updatingIds.includes(didId)
  }

  function mergeUpdatedDid(updatedDid: DidNumber) {
    setDidNumbers((prev) =>
      prev.map((item) => (item.id === updatedDid.id ? updatedDid : item))
    )
  }

  async function handleAddDid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const cleanedPhone = phoneNumber.trim().replace(/[\s()-]/g, '')
    if (!E164_REGEX.test(cleanedPhone)) {
      setError('Enter a valid E.164 DID number (example: +14155550123)')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/settings/did-numbers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: cleanedPhone, provider }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add DID number')
      }

      setDidNumbers((prev) => [data, ...prev])
      setPhoneNumber('')
      setProvider('telnyx')
      setSuccess('DID number added successfully')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add DID number')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAssignDid(did: DidNumber, assignedAgentId: string | null) {
    const currentAssignedAgentId = did.assignedAgent?.id || null
    if (currentAssignedAgentId === assignedAgentId) return

    setError('')
    setSuccess('')
    setDidUpdating(did.id, true)

    try {
      const res = await fetch(`/api/settings/did-numbers/${did.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedAgentId }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update DID assignment')
      }

      mergeUpdatedDid(data)
      setSuccess('DID assignment updated')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update DID assignment')
    } finally {
      setDidUpdating(did.id, false)
    }
  }

  async function handleToggleDidStatus(did: DidNumber) {
    setError('')
    setSuccess('')
    setDidUpdating(did.id, true)

    try {
      const res = await fetch(`/api/settings/did-numbers/${did.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !did.isActive }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update DID status')
      }

      mergeUpdatedDid(data)
      setSuccess(`DID marked as ${data.isActive ? 'active' : 'inactive'}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update DID status')
    } finally {
      setDidUpdating(did.id, false)
    }
  }

  async function handleDeleteDid(did: DidNumber) {
    const confirmed = window.confirm(`Delete DID number ${did.phoneNumber}?`)
    if (!confirmed) return

    setDeletingId(did.id)
    setError('')
    setSuccess('')

    try {
      const res = await fetch(`/api/settings/did-numbers/${did.id}`, {
        method: 'DELETE',
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete DID number')
      }

      setDidNumbers((prev) => prev.filter((item) => item.id !== did.id))
      setSuccess('DID number deleted')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete DID number')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage telephony settings and DID numbers for outbound calls.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Phone className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900">Add DID Number</h2>
        </div>

        <form onSubmit={handleAddDid} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 mb-1.5">
              DID Number (E.164)
            </label>
            <input
              id="phoneNumber"
              name="phoneNumber"
              type="text"
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              className={inputClasses}
              placeholder="+14155550123"
              required
            />
          </div>

          <div>
            <label htmlFor="provider" className="block text-sm font-medium text-gray-700 mb-1.5">
              Provider
            </label>
            <select
              id="provider"
              name="provider"
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
              className={inputClasses}
            >
              <option value="telnyx">Telnyx</option>
            </select>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add DID
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Configured DID Numbers</h2>
          <span className="text-sm text-gray-500">
            {filteredDidNumbers.length} of {didNumbers.length}
          </span>
        </div>
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/50">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className={`${inputClasses} pl-9`}
                placeholder="Search number, provider, or agent"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | 'active' | 'inactive')
              }
              className={inputClasses}
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
            <select
              value={assignmentFilter}
              onChange={(event) =>
                setAssignmentFilter(
                  event.target.value as 'all' | 'assigned' | 'unassigned'
                )
              }
              className={inputClasses}
            >
              <option value="all">All assignments</option>
              <option value="assigned">Assigned only</option>
              <option value="unassigned">Unassigned only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-sm text-gray-500 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading DID numbers...
          </div>
        ) : didNumbers.length === 0 ? (
          <div className="px-6 py-10 text-sm text-gray-500">
            No DID numbers added yet.
          </div>
        ) : filteredDidNumbers.length === 0 ? (
          <div className="px-6 py-10 text-sm text-gray-500">
            No DID numbers match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 text-left">
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Number
                  </th>
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Provider
                  </th>
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Assigned Agent
                  </th>
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-6 py-3.5 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredDidNumbers.map((did) => (
                  <tr key={did.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{did.phoneNumber}</td>
                    <td className="px-6 py-4 text-sm text-gray-600 capitalize">{did.provider}</td>
                    <td className="px-6 py-4 text-sm text-gray-600 min-w-[220px]">
                      <select
                        value={did.assignedAgent?.id || ''}
                        onChange={(event) =>
                          void handleAssignDid(did, event.target.value || null)
                        }
                        disabled={isDidUpdating(did.id)}
                        className={inputClasses}
                      >
                        <option value="">Unassigned</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                            did.isActive
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {did.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleDidStatus(did)}
                          disabled={isDidUpdating(did.id)}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {did.isActive ? 'Set Inactive' : 'Set Active'}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(did.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteDid(did)}
                        disabled={deletingId === did.id || isDidUpdating(did.id)}
                        className="inline-flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {deletingId === did.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
