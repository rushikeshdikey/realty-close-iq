'use client'

import { useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Upload, FileSpreadsheet, Loader2, CheckCircle2, AlertTriangle, X, Download } from 'lucide-react'

interface LeadUploadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface ParsedRow {
  name: string
  phone: string
  email: string
  source: string
  budget: string
  configPref: string
  language: string
  notes: string
}

type ImportState = 'upload' | 'preview' | 'importing' | 'done'

const COLUMN_MAP: Record<string, keyof ParsedRow> = {
  name: 'name',
  'full name': 'name',
  'lead name': 'name',
  phone: 'phone',
  'phone number': 'phone',
  mobile: 'phone',
  'mobile number': 'phone',
  email: 'email',
  'email address': 'email',
  source: 'source',
  'lead source': 'source',
  budget: 'budget',
  config: 'configPref',
  'config preference': 'configPref',
  configuration: 'configPref',
  language: 'language',
  notes: 'notes',
  remarks: 'notes',
  comment: 'notes',
  comments: 'notes',
}

function mapColumns(headers: string[]): Record<number, keyof ParsedRow> {
  const mapping: Record<number, keyof ParsedRow> = {}
  headers.forEach((header, index) => {
    const normalized = header.toLowerCase().trim()
    if (COLUMN_MAP[normalized]) {
      mapping[index] = COLUMN_MAP[normalized]
    }
  })
  return mapping
}

function downloadSampleFile() {
  const sampleData = [
    ['Name', 'Phone', 'Email', 'Source', 'Budget', 'Config', 'Language', 'Notes'],
    ['Rahul Sharma', '9876543210', 'rahul@example.com', 'MAGICBRICKS', '5000000', '2BHK', 'hi-IN', 'Interested in east-facing flat'],
    ['Priya Patel', '9123456789', 'priya@example.com', 'HOUSING', '7500000', '3BHK', 'hi-IN', 'Looking for immediate possession'],
    ['Amit Kumar', '8765432109', '', 'REFERRAL', '4000000', '1BHK', 'hi-IN', ''],
  ]

  const ws = XLSX.utils.aoa_to_sheet(sampleData)
  ws['!cols'] = [
    { wch: 18 }, { wch: 14 }, { wch: 24 }, { wch: 14 },
    { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 35 },
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Leads')
  XLSX.writeFile(wb, 'leads_sample_template.xlsx')
}

export function LeadUploadModal({ open, onOpenChange }: LeadUploadModalProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<ImportState>('upload')
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [parseError, setParseError] = useState('')
  const [result, setResult] = useState<{
    imported: number
    skipped: number
    errors: string[]
    total: number
  } | null>(null)

  const reset = useCallback(() => {
    setState('upload')
    setRows([])
    setFileName('')
    setParseError('')
    setResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  function handleClose(isOpen: boolean) {
    if (!isOpen) {
      reset()
    }
    onOpenChange(isOpen)
  }

  function parseFile(file: File) {
    setParseError('')
    setFileName(file.name)

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 })

        if (jsonData.length < 2) {
          setParseError('File must have a header row and at least one data row.')
          return
        }

        const headers = jsonData[0].map((h) => String(h || ''))
        const columnMapping = mapColumns(headers)

        if (!Object.values(columnMapping).includes('name')) {
          setParseError('Could not find a "Name" column. Required columns: Name, Phone.')
          return
        }
        if (!Object.values(columnMapping).includes('phone')) {
          setParseError('Could not find a "Phone" column. Required columns: Name, Phone.')
          return
        }

        const parsed: ParsedRow[] = []
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i]
          if (!row || row.every((cell) => !cell)) continue

          const parsedRow: ParsedRow = {
            name: '',
            phone: '',
            email: '',
            source: '',
            budget: '',
            configPref: '',
            language: '',
            notes: '',
          }

          Object.entries(columnMapping).forEach(([colIndex, field]) => {
            const value = String(row[Number(colIndex)] || '').trim()
            parsedRow[field] = value
          })

          if (parsedRow.name || parsedRow.phone) {
            parsed.push(parsedRow)
          }
        }

        if (parsed.length === 0) {
          setParseError('No valid data rows found in the file.')
          return
        }

        setRows(parsed)
        setState('preview')
      } catch {
        setParseError('Failed to parse file. Ensure it is a valid CSV or Excel file.')
      }
    }
    reader.readAsArrayBuffer(file)
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) parseFile(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) parseFile(file)
  }

  async function handleImport() {
    setState('importing')
    try {
      const res = await fetch('/api/leads/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads: rows }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Import failed')
      }
      setResult(data)
      setState('done')
    } catch (err: any) {
      setParseError(err.message)
      setState('preview')
    }
  }

  function handleDone() {
    handleClose(false)
    router.refresh()
  }

  const previewRows = rows.slice(0, 5)
  const validCount = rows.filter((r) => r.name && r.phone.replace(/\D/g, '').length === 10).length

  return (
    <AlertDialog open={open} onOpenChange={handleClose}>
      <AlertDialogContent className="max-w-2xl sm:max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            {state === 'done' ? 'Import Complete' : 'Upload Leads'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {state === 'upload' && 'Upload a CSV or Excel file to bulk import leads.'}
            {state === 'preview' && `${rows.length} rows found in ${fileName}. Review before importing.`}
            {state === 'importing' && 'Importing leads...'}
            {state === 'done' && 'Your leads have been imported.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          {/* Upload State */}
          {state === 'upload' && (
            <>
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                  dragOver
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                }`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm font-medium">
                  Drag & drop your file here, or click to browse
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Supports .csv, .xlsx, .xls files
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-medium">Required columns: Name, Phone</p>
                  <p>
                    Optional: Email, Source, Budget, Config, Language, Notes
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={downloadSampleFile}
                >
                  <Download className="w-3.5 h-3.5" />
                  Sample File
                </Button>
              </div>
            </>
          )}

          {/* Preview State */}
          {state === 'preview' && (
            <>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{rows.length} rows</Badge>
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  {validCount} valid
                </Badge>
                {rows.length - validCount > 0 && (
                  <Badge variant="secondary" className="bg-red-100 text-red-800">
                    {rows.length - validCount} with issues
                  </Badge>
                )}
              </div>

              <div className="border rounded-lg overflow-auto max-h-60">
                <table className="w-full text-xs table-fixed">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b bg-muted/80">
                      <th className="text-left px-3 py-2 font-medium w-[40px]">#</th>
                      <th className="text-left px-3 py-2 font-medium w-[25%]">Name</th>
                      <th className="text-left px-3 py-2 font-medium w-[20%]">Phone</th>
                      <th className="text-left px-3 py-2 font-medium w-[25%]">Email</th>
                      <th className="text-left px-3 py-2 font-medium w-[15%]">Source</th>
                      <th className="text-right px-3 py-2 font-medium w-[15%]">Budget</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {previewRows.map((row, i) => {
                      const phoneClean = row.phone.replace(/\D/g, '')
                      const hasError = !row.name || phoneClean.length !== 10
                      return (
                        <tr
                          key={i}
                          className={hasError ? 'bg-red-50' : 'even:bg-muted/20'}
                        >
                          <td className="px-3 py-2 text-muted-foreground tabular-nums">
                            {i + 1}
                          </td>
                          <td className="px-3 py-2 truncate">
                            {row.name || (
                              <span className="text-red-500">Missing</span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums">
                            {phoneClean.length === 10 ? (
                              row.phone
                            ) : (
                              <span className="text-red-500">
                                {row.phone || 'Missing'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground truncate">
                            {row.email || '-'}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {row.source || 'OTHER'}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground text-right tabular-nums">
                            {row.budget || '-'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {rows.length > 5 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground border-t bg-muted/30">
                    ...and {rows.length - 5} more rows
                  </div>
                )}
              </div>
            </>
          )}

          {/* Importing State */}
          {state === 'importing' && (
            <div className="flex flex-col items-center py-8 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Importing {rows.length} leads...
              </p>
            </div>
          )}

          {/* Done State */}
          {state === 'done' && result && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 rounded-lg bg-green-50 border border-green-200">
                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-800">
                    {result.imported} leads imported successfully
                  </p>
                  {result.skipped > 0 && (
                    <p className="text-xs text-green-700 mt-0.5">
                      {result.skipped} skipped (duplicates or invalid data)
                    </p>
                  )}
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <p className="text-sm font-medium text-amber-800">
                      {result.errors.length} issues
                    </p>
                  </div>
                  <ul className="text-xs text-amber-700 space-y-1 max-h-32 overflow-auto">
                    {result.errors.slice(0, 10).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {result.errors.length > 10 && (
                      <li>...and {result.errors.length - 10} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Parse Error */}
          {parseError && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {parseError}
            </div>
          )}
        </div>

        <AlertDialogFooter>
          {state === 'upload' && (
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          )}
          {state === 'preview' && (
            <>
              <Button variant="outline" onClick={reset}>
                Back
              </Button>
              <Button onClick={handleImport} disabled={validCount === 0}>
                Import {validCount} Leads
              </Button>
            </>
          )}
          {state === 'done' && (
            <Button onClick={handleDone}>Done</Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
