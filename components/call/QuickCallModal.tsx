'use client'

import { useRouter } from 'next/navigation'
import { Phone } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogMedia,
} from '@/components/ui/alert-dialog'
import { CallInitiator } from './CallInitiator'

interface QuickCallModalProps {
  isOpen: boolean
  onClose: () => void
  lead?: {
    id: string
    name: string
    phone: string
  }
}

export function QuickCallModal({ isOpen, onClose, lead }: QuickCallModalProps) {
  const router = useRouter()

  const handleCallStarted = (sessionId: string) => {
    onClose()
    const params = new URLSearchParams({
      name: lead?.name || '',
      phone: lead?.phone || '',
    })
    router.push(`/call/${lead?.id}/${sessionId}?${params.toString()}`)
  }

  return (
    <AlertDialog open={isOpen && !!lead} onOpenChange={(open) => { if (!open) onClose() }}>
      <AlertDialogContent className="max-w-md sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-indigo-100">
            <Phone className="w-5 h-5 text-indigo-600" />
          </AlertDialogMedia>
          <AlertDialogTitle>Start Call</AlertDialogTitle>
          <AlertDialogDescription>
            Initiate a call with {lead?.name}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {lead && (
          <CallInitiator
            leadId={lead.id}
            leadName={lead.name}
            leadPhone={lead.phone}
            onCallStarted={handleCallStarted}
            onError={(error) => {
              console.error('Call error:', error)
            }}
          />
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
