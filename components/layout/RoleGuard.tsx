'use client'

import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'

interface RoleGuardProps {
  allowedRoles: string[]
  children: React.ReactNode
}

export default function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { data: session } = useSession()

  if (!session) return null

  const userRole = (session.user as any)?.role
  if (!allowedRoles.includes(userRole)) {
    redirect('/dashboard')
  }

  return <>{children}</>
}
