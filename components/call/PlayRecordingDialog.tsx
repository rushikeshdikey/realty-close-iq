'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface PlayRecordingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  recordingUrl?: string
}

export function PlayRecordingDialog({
  open,
  onOpenChange,
  recordingUrl,
}: PlayRecordingDialogProps) {
  const hasValidUrl =
    recordingUrl &&
    !recordingUrl.includes('example.com') &&
    (recordingUrl.startsWith('http://') || recordingUrl.startsWith('https://'))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Call Recording</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {hasValidUrl ? (
            <audio controls className="w-full" src={recordingUrl}>
              Your browser does not support the audio element.
            </audio>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground text-sm">
                No recording available for this call.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Recordings are generated after the call ends and may take a few minutes to process.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
