import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import DidNumbersSettings from '@/components/settings/DidNumbersSettings'

export default async function SettingsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as { role?: string }
  if (user.role !== 'BUILDER_ADMIN') {
    redirect('/dashboard')
  }

  return <DidNumbersSettings />
}
