'use client'

import { useState } from 'react'
import { Search } from 'lucide-react'
import { getInitials } from '@/lib/utils'
import { SearchOverlay } from '@/components/layout/SearchOverlay'
import { NotificationsPopover } from '@/components/layout/NotificationsPopover'

interface NavbarProps {
  userName: string
  role: string
}

export default function Navbar({ userName, role }: NavbarProps) {
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 bg-background border-b border-border px-6 py-3">
      <div className="flex items-center justify-between">
        {/* Search trigger */}
        <button
          onClick={() => setSearchOpen(true)}
          className="relative flex-1 max-w-md flex items-center gap-2 px-3 py-2 bg-muted/50 border border-border rounded-md text-muted-foreground hover:bg-muted transition-colors text-sm"
        >
          <Search className="w-4 h-4" />
          <span>Search leads, projects...</span>
          <kbd className="ml-auto hidden sm:inline-flex px-1.5 py-0.5 bg-background border border-border rounded text-xs font-mono">
            ⌘K
          </kbd>
        </button>

        {/* Right side */}
        <div className="flex items-center gap-4">
          <NotificationsPopover />

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
              {getInitials(userName)}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-medium text-foreground">{userName}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {role.toLowerCase().replace('_', ' ')}
              </p>
            </div>
          </div>
        </div>
      </div>

      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  )
}
