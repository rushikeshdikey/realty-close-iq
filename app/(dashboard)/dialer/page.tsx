import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { DialerClient } from './DialerClient'
import { Phone } from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default async function DialerPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dialer</h1>
        <p className="text-sm text-muted-foreground mt-1">Make direct calls to leads</p>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dialer */}
        <div className="lg:col-span-2">
          <Card className="p-8">
            <DialerClient />
          </Card>
        </div>

        {/* Quick Links */}
        <div className="space-y-4">
          <Card className="p-6">
            <h3 className="font-semibold text-foreground mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <Button variant="outline" asChild className="w-full justify-start gap-3">
                <Link href="/leads">
                  <Phone className="w-4 h-4" />
                  Call from Leads
                </Link>
              </Button>
              <Button variant="outline" asChild className="w-full justify-start gap-3">
                <Link href="/calls">
                  <Phone className="w-4 h-4" />
                  Call History
                </Link>
              </Button>
            </div>
          </Card>

          {/* Tips */}
          <Card className="p-4 bg-blue-50 border-blue-200">
            <h4 className="font-semibold text-blue-900 mb-3">Tips</h4>
            <ul className="text-sm text-blue-800 space-y-2">
              <li>• Use country code for international numbers</li>
              <li>• Calls are recorded and transcribed</li>
              <li>• AI will analyze call outcome</li>
              <li>• Add notes after each call</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
