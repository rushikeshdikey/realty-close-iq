import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Sidebar from '@/components/layout/Sidebar'
import Navbar from '@/components/layout/Navbar'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const user = session.user as any

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar role={user.role} userName={user.name || 'User'} />
      <div className="ml-64">
        <Navbar userName={user.name || 'User'} role={user.role} />
        <main className="p-6">{children}</main>
      </div>
    </div>
  )
}
