import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import {
  Building2,
  MapPin,
  ShieldCheck,
  ArrowLeft,
  Users,
  Layers,
  IndianRupee,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

function getUnitStatusColor(status: string): string {
  const colors: Record<string, string> = {
    AVAILABLE: 'bg-green-100 text-green-800',
    HOLD: 'bg-yellow-100 text-yellow-800',
    BOOKED: 'bg-blue-100 text-blue-800',
  }
  return colors[status] || 'bg-gray-100 text-gray-800'
}

export default async function ProjectDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const project = await prisma.project.findFirst({
    where: {
      id: params.id,
      builderId: user.builderId,
    },
    include: {
      units: {
        orderBy: [{ config: 'asc' }, { floor: 'asc' }],
      },
      _count: {
        select: { leads: true },
      },
    },
  })

  if (!project) notFound()

  const unitStats = {
    total: project.units.length,
    available: project.units.filter((u) => u.status === 'AVAILABLE').length,
    hold: project.units.filter((u) => u.status === 'HOLD').length,
    booked: project.units.filter((u) => u.status === 'BOOKED').length,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="p-2 bg-indigo-50 rounded-lg">
                <Building2 className="w-6 h-6 text-indigo-600" />
              </div>
              {project.name}
            </h1>
            <div className="flex items-center gap-4 mt-2">
              <span className="flex items-center gap-1 text-sm text-gray-500">
                <MapPin className="w-4 h-4" />
                {project.location}
              </span>
              {project.rera && (
                <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 rounded-full px-2.5 py-1">
                  <ShieldCheck className="w-3 h-3" />
                  RERA: {project.rera}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-500">Total Units</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{unitStats.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-sm text-gray-500">Available</span>
          </div>
          <p className="text-2xl font-bold text-green-600">{unitStats.available}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
            <span className="text-sm text-gray-500">On Hold</span>
          </div>
          <p className="text-2xl font-bold text-yellow-600">{unitStats.hold}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-500">Assigned Leads</span>
          </div>
          <p className="text-2xl font-bold text-indigo-600">{project._count.leads}</p>
        </div>
      </div>

      {/* Description */}
      {project.description && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Description</h2>
          <p className="text-sm text-gray-600 leading-relaxed">{project.description}</p>
        </div>
      )}

      {/* Amenities */}
      {project.amenities.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Amenities</h2>
          <div className="flex flex-wrap gap-2">
            {project.amenities.map((amenity, i) => (
              <span
                key={i}
                className="px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 rounded-full"
              >
                {amenity}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Units Table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Units ({project.units.length})
          </h2>
        </div>
        {project.units.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No units added to this project yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Config
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Floor
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Area (sq ft)
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Price Range
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {project.units.map((unit) => (
                  <tr key={unit.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3.5 text-sm font-medium text-gray-900">
                      {unit.config}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-gray-600">
                      {unit.floor !== null ? `Floor ${unit.floor}` : '-'}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-gray-600">
                      {unit.areaSqft.toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-gray-600">
                      {formatCurrency(unit.priceMin)} - {formatCurrency(unit.priceMax)}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full ${getUnitStatusColor(unit.status)}`}
                      >
                        {unit.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
