'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { formatCurrency, getLeadStatusColor } from '@/lib/utils'
import { Phone, MessageSquare, MoreVertical, Plus } from 'lucide-react'
import { QuickCallModal } from '@/components/call/QuickCallModal'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'

interface Lead {
  id: string
  name: string
  email?: string | null
  phone: string
  budget?: number | null
  status: string
  project?: { name: string } | null
  agent?: { name: string } | null
  updatedAt: Date
}

interface LeadsTableClientProps {
  leads: Lead[]
}

export function LeadsTableClient({ leads }: LeadsTableClientProps) {
  const router = useRouter()
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [showCallModal, setShowCallModal] = useState(false)

  const handleCallClick = (lead: Lead) => {
    setSelectedLead(lead)
    setShowCallModal(true)
  }

  const handleRowClick = (
    e: React.MouseEvent<HTMLTableRowElement>,
    leadId: string
  ) => {
    const target = e.target as HTMLElement
    if (target.closest('a,button,input,select,textarea,[data-no-row-click="true"]')) {
      return
    }
    router.push(`/leads/${leadId}`)
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="text-left font-medium text-gray-500 px-6 py-3">Name</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Phone</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Budget</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Status</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Project</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Agent</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Last Contact</th>
                <th className="text-left font-medium text-gray-500 px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={(e) => handleRowClick(e, lead.id)}
                  className="hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium text-gray-900 hover:text-indigo-600 transition-colors"
                    >
                      {lead.name}
                    </Link>
                    {lead.email && (
                      <p className="text-xs text-gray-400 mt-0.5">{lead.email}</p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-600">{lead.phone}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.budget ? formatCurrency(lead.budget) : '-'}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant="secondary"
                      className={getLeadStatusColor(lead.status)}
                    >
                      {lead.status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.project?.name || '-'}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {lead.agent?.name || 'Unassigned'}
                  </td>
                  <td className="px-6 py-4 text-gray-400 text-xs">
                    {lead.updatedAt.toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Call lead"
                        onClick={() => handleCallClick(lead)}
                      >
                        <Phone className="w-4 h-4 text-blue-600" />
                      </Button>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" title="More options">
                            <MoreVertical className="w-4 h-4 text-gray-400" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleCallClick(lead)}>
                            <Phone className="w-4 h-4 mr-2" />
                            Call Now
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toast.info('SMS feature coming soon!')}>
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Send SMS
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {leads.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-gray-500">No leads found.</p>
              <Button variant="link" asChild className="mt-2">
                <Link href="/leads/new">
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add your first lead
                </Link>
              </Button>
            </div>
          )}
        </div>
      </Card>

      {selectedLead && (
        <QuickCallModal
          isOpen={showCallModal}
          onClose={() => {
            setShowCallModal(false)
            setSelectedLead(null)
          }}
          lead={{
            id: selectedLead.id,
            name: selectedLead.name,
            phone: selectedLead.phone,
          }}
        />
      )}
    </>
  )
}
