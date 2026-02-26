import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Building2, MapPin, ShieldCheck, Layers, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default async function ProjectsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const user = session.user as any

  const projects = await prisma.project.findMany({
    where: { builderId: user.builderId },
    include: {
      _count: {
        select: {
          units: true,
          leads: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Projects</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {projects.length} project{projects.length !== 1 ? 's' : ''} total
          </p>
        </div>
        <Button asChild>
          <Link href="/projects/new">
            <Plus className="w-4 h-4" />
            Add Project
          </Link>
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Building2 className="w-12 h-12 text-muted mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-1">No projects yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Add your first project to start assigning leads.
            </p>
            <Button asChild>
              <Link href="/projects/new">
                <Plus className="w-4 h-4" />
                Add Project
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="block group"
            >
              <Card className="hover:shadow-md hover:border-primary/20 transition-all">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 bg-primary/5 rounded-lg group-hover:bg-primary/10 transition-colors">
                      <Building2 className="w-5 h-5 text-primary" />
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">
                    {project.name}
                  </h3>

                  <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
                    <MapPin className="w-3.5 h-3.5" />
                    {project.location}
                  </div>

                  {project.rera && (
                    <Badge variant="secondary" className="mb-3 bg-green-50 text-green-700 hover:bg-green-50">
                      <ShieldCheck className="w-3 h-3 mr-1" />
                      RERA: {project.rera}
                    </Badge>
                  )}

                  <div className="flex items-center gap-4 pt-3 border-t">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Layers className="w-3.5 h-3.5" />
                      {project._count.units} unit{project._count.units !== 1 ? 's' : ''}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {project._count.leads} lead{project._count.leads !== 1 ? 's' : ''}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
