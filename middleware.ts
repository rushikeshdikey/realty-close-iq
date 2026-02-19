import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

const adminOnlyPaths = ['/agents', '/analytics']

export default auth((req) => {
  const { pathname } = req.nextUrl

  // Allow auth pages and API routes
  if (pathname.startsWith('/login') || pathname.startsWith('/api')) {
    return NextResponse.next()
  }

  // Redirect unauthenticated users to login
  if (!req.auth) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  // Block agents from admin-only pages
  const isAdminRoute = adminOnlyPaths.some((path) => pathname.startsWith(path))
  if (isAdminRoute && (req.auth.user as any)?.role !== 'BUILDER_ADMIN') {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
