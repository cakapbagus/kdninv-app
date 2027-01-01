'use client'

import { useEffect, useState } from 'react'
import { X, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { Pengajuan } from '@/types'
import { ACCENT } from '@/lib/constants'
import { exportHistory, ExportFormat } from '@/lib/export-history'

interface Props {
  view: Pengajuan[]
  all: Pengajuan[]
  onClose: () => void
}

export default function ExportModal({ view, all, onClose }: Props) {
  const [scope, setScope] = useState<'view' | 'all'>(view.length ? 'view' : 'all')
  const [type, setType] = useState<ExportFormat>('xlsx')
  const [busy, setBusy] = useState(false)
  const data = scope === 'view' ? view : all

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await exportHistory(data, type)
      onClose()
    } catch {
      toast.error('Gagal mengekspor data')
      setBusy(false)
    }
  }

  const option = (checked: boolean) => ({
    background: checked ? 'var(--accent-soft)' : 'var(--surface-soft)',
    border: `1px solid ${checked ? ACCENT : 'var(--border-soft)'}`,
    color: 'var(--text-1)',
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
      <form onSubmit={submit} onClick={e => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-labelledby="export-title"
        className="relative w-full max-w-sm rounded-2xl p-6 space-y-4"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: '0 8px 40px rgba(30,50,80,0.15)' }}>
        <div className="flex items-center justify-between">
          <h2 id="export-title" className="font-semibold" style={{ color: 'var(--text-1)' }}>Export History</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg" style={{ color: 'var(--text-3)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <fieldset className="space-y-2">
          <legend className="label-field">Data</legend>
          {([['view', 'Sesuai tampilan', view.length], ['all', 'Semua', all.length]] as const).map(([value, label, count]) => (
            <label key={value} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer"
              style={option(scope === value)}>
              <input type="radio" name="scope" checked={scope === value} disabled={!count} autoFocus={scope === value}
                onChange={() => setScope(value)} />
              <span className="flex-1">{label}</span>
              <span className="text-xs" style={{ color: 'var(--text-3)' }}>{count} nota</span>
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend className="label-field">Format</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['xlsx', 'csv'] as const).map(value => (
              <label key={value} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer"
                style={option(type === value)}>
                <input type="radio" name="format" checked={type === value} onChange={() => setType(value)} />
                {value.toUpperCase()}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={busy || !data.length}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold !text-white disabled:opacity-60"
          style={{ background: ACCENT }}>
          <Download className="w-4 h-4" />
          {busy ? 'Memproses...' : 'Export'}
        </button>
      </form>
    </div>
  )
}
