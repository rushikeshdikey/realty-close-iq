import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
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
    LOST: 'bg-gray-100 text-gray-600',
  }
  return colors[status] || 'bg-gray-100 text-gray-600'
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

export function formatPhone(phone: string): string {
  if (!phone) return ''
  const cleaned = phone.replace(/\D/g, '')
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`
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
