'use client'

import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LeadUploadModal } from '@/components/leads/LeadUploadModal'

export function BulkUploadButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="w-4 h-4" />
        Bulk Upload
      </Button>
      <LeadUploadModal open={open} onOpenChange={setOpen} />
    </>
  )
}
