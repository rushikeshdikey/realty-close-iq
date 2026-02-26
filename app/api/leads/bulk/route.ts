import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

const VALID_SOURCES = [
  'MAGICBRICKS',
  'NINETYNINE',
  'HOUSING',
  'WALKIN',
  'REFERRAL',
  'META',
  'OTHER',
]

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = session.user as any

  try {
    const body = await request.json()
    const { leads } = body as { leads: Record<string, string>[] }

    if (!Array.isArray(leads) || leads.length === 0) {
      return NextResponse.json(
        { error: 'Provide a non-empty array of leads' },
        { status: 400 }
      )
    }

    if (leads.length > 500) {
      return NextResponse.json(
        { error: 'Maximum 500 leads per batch' },
        { status: 400 }
      )
    }

    const errors: string[] = []
    const validLeads: {
      name: string
      phone: string
      email: string | null
      source: string
      budget: number | null
      configPref: string | null
      language: string
      notes: string | null
      builderId: string
      agentId: string
    }[] = []

    const existingPhones = new Set(
      (
        await prisma.lead.findMany({
          where: { builderId: user.builderId },
          select: { phone: true },
        })
      ).map((l) => l.phone)
    )

    const seenPhones = new Set<string>()

    for (let i = 0; i < leads.length; i++) {
      const row = leads[i]
      const rowNum = i + 1

      const name = (row.name || '').trim()
      const phone = (row.phone || '').trim().replace(/\D/g, '')
      const email = (row.email || '').trim() || null
      const source = (row.source || 'OTHER').trim().toUpperCase()
      const budgetStr = (row.budget || '').trim()
      const configPref = (row.configPref || row.config || '').trim() || null
      const language = (row.language || 'hi-IN').trim()
      const notes = (row.notes || '').trim() || null

      if (!name) {
        errors.push(`Row ${rowNum}: Name is required`)
        continue
      }

      if (!phone || phone.length !== 10) {
        errors.push(`Row ${rowNum}: Invalid phone number (need 10 digits)`)
        continue
      }

      if (existingPhones.has(phone) || seenPhones.has(phone)) {
        errors.push(`Row ${rowNum}: Duplicate phone ${phone}, skipped`)
        continue
      }

      const budget = budgetStr ? parseFloat(budgetStr) : null
      if (budgetStr && isNaN(budget!)) {
        errors.push(`Row ${rowNum}: Invalid budget value`)
        continue
      }

      const validSource = (VALID_SOURCES.includes(source) ? source : 'OTHER') as any

      seenPhones.add(phone)
      validLeads.push({
        name,
        phone,
        email,
        source: validSource,
        budget,
        configPref,
        language,
        notes,
        builderId: user.builderId,
        agentId: user.id,
      })
    }

    let imported = 0
    if (validLeads.length > 0) {
      const result = await prisma.lead.createMany({
        data: validLeads as any,
        skipDuplicates: true,
      })
      imported = result.count
    }

    return NextResponse.json({
      imported,
      skipped: leads.length - validLeads.length,
      errors,
      total: leads.length,
    })
  } catch (error: any) {
    console.error('Bulk import error:', error)
    return NextResponse.json(
      { error: 'Failed to import leads' },
      { status: 500 }
    )
  }
}
