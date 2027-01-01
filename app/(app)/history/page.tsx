'use client'

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import { Pengajuan, Status } from '@/types'
import { FileText, RefreshCw, Pencil, Filter, ArrowUp, ArrowDown, ArrowUpDown, Download } from 'lucide-react'
import ExportModal from '@/components/ExportModal'
import DetailModal from '@/components/DetailModal'
import { ACCENT } from '@/lib/constants'
import { getPhase } from '@/lib/freeze'
import EditModal from '@/components/EditModal'
import { StatusBadge } from '@/components/ui/Helpers'

type SortKey = 'no_nota' | 'barang' | 'total' | 'status' | 'tanggal'
type Sort = { key: SortKey; dir: 'asc' | 'desc' }

const DEFAULT_SORT: Sort = { key: 'tanggal', dir: 'desc' }
const PAGE_SIZES = [10, 25, 50]

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'no_nota', label: 'No. Nota' },
  { key: 'barang', label: 'Barang' },
  { key: 'total', label: 'Total' },
  { key: 'status', label: 'Status' },
  { key: 'tanggal', label: 'Tanggal Pengajuan' },
]

// Urutan alur, bukan abjad
const STATUS_ORDER: Record<Status, number> = { pending: 0, approved: 1, finished: 2, rejected: 3 }

const compareBy: Record<SortKey, (a: Pengajuan, b: Pengajuan) => number> = {
  no_nota: (a, b) => a.no_nota.localeCompare(b.no_nota, 'id', { numeric: true }),
  barang: (a, b) => (a.items?.[0]?.nama_barang ?? '').localeCompare(b.items?.[0]?.nama_barang ?? '', 'id'),
  total: (a, b) => Number(a.grand_total) - Number(b.grand_total),
  status: (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status],
  tanggal: (a, b) => new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime(),
}

export default function HistoryPage() {
  const [pengajuan, setPengajuan] = useState<Pengajuan[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Pengajuan | null>(null)
  const [editTarget, setEditTarget] = useState<Pengajuan | null>(null)

  const load = async () => {
    setLoading(true)
    const res = await fetch('/api/pengajuan?mine=1')
    if (res.ok) setPengajuan(await res.json())
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<Status | 'all'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [showExport, setShowExport] = useState(false)

  useEffect(() => { setPage(1) }, [search, status, dateFrom, dateTo, sort, pageSize])

  const query = search.trim().toLowerCase()
  const filtered = pengajuan
    .filter(p => {
      if (status !== 'all' && p.status !== status) return false
      if (dateFrom || dateTo) {
        const day = format(new Date(p.submitted_at), 'yyyy-MM-dd')
        if (dateFrom && day < dateFrom) return false
        if (dateTo && day > dateTo) return false
      }
      if (!query) return true
      return [p.no_nota, p.nama_penerima, p.keterangan, ...(p.items ?? []).map(i => i.nama_barang)]
        .some(v => v?.toLowerCase().includes(query))
    })
    .sort((a, b) => compareBy[sort.key](a, b) * (sort.dir === 'asc' ? 1 : -1))

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages) // data bisa berkurang setelah refresh/edit
  const start = (currentPage - 1) * pageSize
  const paged = filtered.slice(start, start + pageSize)

  // "Semua" mengabaikan filter, tetapi tetap memakai urutan aktif
  const allSorted = [...pengajuan].sort((a, b) => compareBy[sort.key](a, b) * (sort.dir === 'asc' ? 1 : -1))

  const hasFilter = Boolean(search || status !== 'all' || dateFrom || dateTo)

  const resetFilter = () => {
    setSearch('')
    setStatus('all')
    setDateFrom('')
    setDateTo('')
  }

  const toggleSort = (key: SortKey) =>
    setSort(s => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between animate-fadeInUp">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-1)', fontFamily: "'Poppins',sans-serif" }}>
            History Pengajuan
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-3)' }}>Riwayat semua pengajuan Anda</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowExport(true)} disabled={loading || pengajuan.length === 0}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40"
            style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
            <Download className="w-4 h-4" />
            Export
          </button>
          <button onClick={load}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all"
            style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="glass rounded-xl p-4 animate-fadeInUp">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--text-3)' }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>Filter</span>
          </div>
          {hasFilter && (
            <button type="button" onClick={resetFilter} className="text-xs font-medium" style={{ color: ACCENT }}>
              Reset filter
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="block text-xs mb-1 font-medium" style={{ color: 'var(--text-4)' }}>Pencarian</span>
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} className="input-field"
              placeholder="Nota, barang, penerima..." />
          </label>
          <label className="block">
            <span className="block text-xs mb-1 font-medium" style={{ color: 'var(--text-4)' }}>Status</span>
            <select value={status} onChange={e => setStatus(e.target.value as Status | 'all')} className="input-field">
              <option value="all">Semua</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="finished">Finished</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-xs mb-1 font-medium" style={{ color: 'var(--text-4)' }}>Dari Tanggal</span>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="input-field" />
          </label>
          <label className="block">
            <span className="block text-xs mb-1 font-medium" style={{ color: 'var(--text-4)' }}>Sampai Tanggal</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="input-field" />
          </label>
          <label className="block sm:hidden">
            <span className="block text-xs mb-1 font-medium" style={{ color: 'var(--text-4)' }}>Urutkan</span>
            <select value={`${sort.key}:${sort.dir}`} className="input-field"
              onChange={e => {
                const [key, dir] = e.target.value.split(':')
                setSort({ key: key as SortKey, dir: dir as Sort['dir'] })
              }}>
              {COLUMNS.flatMap(c => (['asc', 'desc'] as const).map(dir => (
                <option key={`${c.key}:${dir}`} value={`${c.key}:${dir}`}>
                  {c.label} ({dir === 'asc' ? 'naik' : 'turun'})
                </option>
              )))}
            </select>
          </label>
        </div>
      </div>

      <div className="glass rounded-2xl overflow-hidden animate-fadeInUp stagger-1">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-7 h-7 border-2 border-indigo-200 rounded-full animate-spin mx-auto"
              style={{ borderTopColor: ACCENT }} />
          </div>
        ) : pengajuan.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--text-4)' }} />
            <p className="font-medium" style={{ color: 'var(--text-3)' }}>Belum ada pengajuan</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--text-4)' }} />
            <p className="font-medium" style={{ color: 'var(--text-3)' }}>Tidak ada hasil</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface-soft)' }}>
                    {COLUMNS.map(c => {
                      const active = sort.key === c.key
                      const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
                      return (
                        <th key={c.key} className="text-left px-5 py-3.5"
                          aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                          <button type="button" onClick={() => toggleSort(c.key)}
                            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
                            style={{ color: active ? ACCENT : 'var(--text-3)' }}>
                            {c.label}
                            <Icon className="w-3 h-3" />
                          </button>
                        </th>
                      )
                    })}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {paged.map((p, i) => (
                    <tr key={`desktop-${p.id}`}
                      className="transition-colors cursor-pointer"
                      style={{ borderBottom: i < paged.length - 1 ? '1px solid var(--border-soft)' : 'none' }}
                      onClick={() => setSelected(p)}>
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-xs font-semibold" style={{ color: ACCENT }}>{p.no_nota}</span>
                      </td>
                      <td className="px-5 py-3.5" style={{ color: 'var(--text-2)' }}>
                        {p.items?.[0]?.nama_barang || '-'}
                        {p.items?.length > 1 && <span className="text-xs" style={{ color: 'var(--text-4)' }}> +{p.items.length - 1}</span>}
                      </td>
                      <td className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text-1)' }}>
                        {formatCurrency(Number(p.grand_total))}
                      </td>
                      <td className="px-5 py-3.5"><StatusBadge status={p.status} /></td>
                      <td className="px-5 py-3.5 text-xs" style={{ color: 'var(--text-4)' }}>
                        {formatDateTime(p.submitted_at)}
                      </td>
                      <td className="px-3 py-3.5">
                        {getPhase() === 'open' && ['pending', 'rejected'].includes(p.status) && (
                          <button onClick={e => { e.stopPropagation(); setEditTarget(p) }}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                            style={{ color: ACCENT, background: 'var(--accent-soft)', border: '1px solid rgba(79,110,247,0.2)' }}>
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="sm:hidden divide-y" style={{ borderColor: 'var(--border-soft)' }}>
              {paged.map(p => (
                <div key={`mobile-${p.id}`} className="p-4 cursor-pointer" onClick={() => setSelected(p)}>
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-mono text-xs font-semibold" style={{ color: ACCENT }}>{p.no_nota}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-sm" style={{ color: 'var(--text-1)' }}>
                    {p.items?.[0]?.nama_barang || '-'}
                  </p>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>
                      {formatCurrency(Number(p.grand_total))}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--text-4)' }}>
                      {formatDateTime(p.submitted_at)}
                    </span>
                  </div>
                  {getPhase() === 'open' && ['pending', 'rejected'].includes(p.status) && (
                    <button onClick={e => { e.stopPropagation(); setEditTarget(p) }}
                      className="mt-2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                      style={{ color: ACCENT, background: 'var(--accent-soft)', border: '1px solid rgba(79,110,247,0.2)' }}>
                      <Pencil className="w-3 h-3" /> Edit Pengajuan
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Paging */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
              style={{ borderTop: '1px solid var(--border)', color: 'var(--text-3)' }}>
              <div className="flex items-center gap-3">
                <span>{start + 1}–{start + paged.length} dari {filtered.length}</span>
                <label className="flex items-center gap-2">
                  Per halaman
                  <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}
                    className="input-field !w-auto !py-1">
                    {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg font-medium disabled:opacity-40"
                  style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
                  Sebelumnya
                </button>
                <span>Halaman {currentPage} dari {totalPages}</span>
                <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg font-medium disabled:opacity-40"
                  style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
                  Berikutnya
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {showExport && (
        <ExportModal view={filtered} all={allSorted} onClose={() => setShowExport(false)} />
      )}

      {editTarget && (
        <EditModal
          pengajuan={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={load}
        />
      )}

      {selected && (
        <DetailModal
          pengajuan={selected}
          onClose={() => setSelected(null)}
          showActions={false}
          onUpdate={load}
        />
      )}
    </div>
  )
}
