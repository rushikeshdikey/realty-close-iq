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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

function getUnitStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    AVAILABLE: 'default',
    HOLD: 'secondary',
    BOOKED: 'outline',
  }
  return variants[status] || 'secondary'
}

function getUnitStatusClassName(status: string): string {
  const colors: Record<string, string> = {
    AVAILABLE: 'bg-green-100 text-green-800 hover:bg-green-100',
    HOLD: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
    BOOKED: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
  }
  return colors[status] || ''
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const project = await prisma.project.findFirst({
    where: {
      id,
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
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-3">
          <Link href="/projects">
            <ArrowLeft className="w-4 h-4" />
            Back to Projects
          </Link>
        </Button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <div className="p-2 bg-primary/5 rounded-lg">
                <Building2 className="w-6 h-6 text-primary" />
              </div>
              {project.name}
            </h1>
            <div className="flex items-center gap-4 mt-2">
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                {project.location}
              </span>
              {project.rera && (
                <Badge variant="secondary" className="bg-green-50 text-green-700 hover:bg-green-50">
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  RERA: {project.rera}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Layers className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total Units</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{unitStats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-sm text-muted-foreground">Available</span>
            </div>
            <p className="text-2xl font-bold text-green-600">{unitStats.available}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-yellow-500" />
              <span className="text-sm text-muted-foreground">On Hold</span>
            </div>
            <p className="text-2xl font-bold text-yellow-600">{unitStats.hold}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Assigned Leads</span>
            </div>
            <p className="text-2xl font-bold text-primary">{project._count.leads}</p>
          </CardContent>
        </Card>
      </div>

      {/* Description */}
      {project.description && (
        <Card>
          <CardContent className="p-5">
            <h2 className="text-sm font-semibold text-foreground mb-2">Description</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{project.description}</p>
          </CardContent>
        </Card>
      )}

      {/* Amenities */}
      {project.amenities.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h2 className="text-sm font-semibold text-foreground mb-3">Amenities</h2>
            <div className="flex flex-wrap gap-2">
              {project.amenities.map((amenity, i) => (
                <Badge key={i} variant="secondary" className="bg-primary/5 text-primary hover:bg-primary/10">
                  {amenity}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Units Table */}
      <Card>
        <CardHeader className="px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-foreground">
            Units ({project.units.length})
          </h2>
        </CardHeader>
        <CardContent className="p-0">
          {project.units.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-muted-foreground">
              No units added to this project yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Config</TableHead>
                    <TableHead>Floor</TableHead>
                    <TableHead>Area (sq ft)</TableHead>
                    <TableHead>Price Range</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {project.units.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell className="font-medium">
                        {unit.config}
                      </TableCell>
                      <TableCell>
                        {unit.floor !== null ? `Floor ${unit.floor}` : '-'}
                      </TableCell>
                      <TableCell>
                        {unit.areaSqft.toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell>
                        {formatCurrency(unit.priceMin)} - {formatCurrency(unit.priceMax)}
                      </TableCell>
                      <TableCell>
                        <Badge className={getUnitStatusClassName(unit.status)}>
                          {unit.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
