import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(0)} L`
  }
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatPhone(phone: string): string {
  if (phone.length === 10) {
    return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
  }
  return phone
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function getLeadStatusColor(status: string): string {
  const colors: Record<string, string> = {
    NEW: 'bg-blue-100 text-blue-800',
    CONTACTED: 'bg-yellow-100 text-yellow-800',
    WARM: 'bg-orange-100 text-orange-800',
    HOT: 'bg-red-100 text-red-800',
    SITE_VISIT: 'bg-purple-100 text-purple-800',
    NEGOTIATION: 'bg-indigo-100 text-indigo-800',
    BOOKED: 'bg-green-100 text-green-800',
    LOST: 'bg-gray-100 text-gray-800',
  }
  return colors[status] || 'bg-gray-100 text-gray-800'
}

export function getLeadSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    MAGICBRICKS: 'MagicBricks',
    NINETYNINE: '99acres',
    HOUSING: 'Housing.com',
    WALKIN: 'Walk-in',
    REFERRAL: 'Referral',
    META: 'Meta Ads',
    OTHER: 'Other',
  }
  return labels[source] || source
}
