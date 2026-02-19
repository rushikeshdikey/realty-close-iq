import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Building2, MapPin, ShieldCheck, Layers, Plus } from 'lucide-react'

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
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <p className="text-sm text-gray-500 mt-1">
            {projects.length} project{projects.length !== 1 ? 's' : ''} total
          </p>
        </div>
        <Link
          href="/projects/new"
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Project
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">No projects yet</h3>
          <p className="text-sm text-gray-500 mb-4">
            Add your first project to start assigning leads.
          </p>
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-indigo-200 transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 bg-indigo-50 rounded-lg group-hover:bg-indigo-100 transition-colors">
                  <Building2 className="w-5 h-5 text-indigo-600" />
                </div>
              </div>

              <h3 className="text-base font-semibold text-gray-900 mb-1 group-hover:text-indigo-600 transition-colors">
                {project.name}
              </h3>

              <div className="flex items-center gap-1 text-sm text-gray-500 mb-3">
                <MapPin className="w-3.5 h-3.5" />
                {project.location}
              </div>

              {project.rera && (
                <div className="flex items-center gap-1 text-xs text-green-700 bg-green-50 rounded-full px-2.5 py-1 w-fit mb-3">
                  <ShieldCheck className="w-3 h-3" />
                  RERA: {project.rera}
                </div>
              )}

              <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-1 text-sm text-gray-500">
                  <Layers className="w-3.5 h-3.5" />
                  {project._count.units} unit{project._count.units !== 1 ? 's' : ''}
                </div>
                <div className="text-sm text-gray-500">
                  {project._count.leads} lead{project._count.leads !== 1 ? 's' : ''}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
