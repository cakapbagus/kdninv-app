import { format } from 'date-fns'
import { Pengajuan } from '@/types'

export type ExportFormat = 'xlsx' | 'csv'

type Value = string | number | Date | null

// Satu baris per barang
const COLUMNS: { header: string; width: number; dateFormat?: string }[] = [
  { header: 'No. Nota', width: 18 },
  { header: 'Tanggal Nota', width: 14, dateFormat: 'yyyy-mm-dd' },
  { header: 'Tanggal Pengajuan', width: 20, dateFormat: 'yyyy-mm-dd hh:mm:ss' },
  { header: 'Status', width: 11 },
  { header: 'Divisi', width: 16 },
  { header: 'Nama Barang', width: 30 },
  { header: 'Jumlah', width: 10 },
  { header: 'Satuan', width: 10 },
  { header: 'Harga', width: 15 },
  { header: 'Total', width: 15 },
  { header: 'Grand Total', width: 15 },
  { header: 'Bank Sumber', width: 14 },
  { header: 'No. Rekening Sumber', width: 22 },
  { header: 'Nama Sumber', width: 22 },
  { header: 'Bank Penerima', width: 14 },
  { header: 'No. Rekening Penerima', width: 22 },
  { header: 'Nama Penerima', width: 22 },
  { header: 'Keterangan', width: 30 },
  { header: 'Alasan Penolakan', width: 30 },
]

function toRows(data: Pengajuan[]): Value[][] {
  return data.flatMap(p => {
    const items = p.items?.length ? p.items : [null]
    return items.map((item, i): Value[] => [
      p.no_nota,
      p.tanggal ? new Date(p.tanggal) : null,
      new Date(p.submitted_at),
      p.status,
      p.divisi,
      item?.nama_barang ?? null,
      item ? Number(item.jumlah) : null,
      item?.satuan ?? null,
      item ? Number(item.harga) : null,
      item ? Number(item.total) : null,
      // hanya di baris pertama agar tidak terjumlah ganda
      i === 0 ? Number(p.grand_total) : null,
      p.bank_sumber,
      p.rekening_sumber,
      p.nama_sumber,
      p.bank_penerima,
      p.rekening_penerima,
      p.nama_penerima,
      p.keterangan,
      p.rejection_reason,
    ])
  })
}

function csvCell(value: Value, dateFormat?: string): string {
  if (value === null || value === undefined) return ''
  let text: string
  if (value instanceof Date) {
    text = format(value, dateFormat?.includes('hh') ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd')
  } else if (typeof value === 'number') {
    text = String(value).replace('.', ',') // desimal regional Indonesia
  } else {
    // cegah CSV/formula injection saat dibuka di Excel
    text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  }
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadCsv(rows: Value[][], fileName: string) {
  const lines = [
    COLUMNS.map(c => csvCell(c.header)),
    ...rows.map(row => row.map((v, i) => csvCell(v, COLUMNS[i].dateFormat))),
  ].map(cells => cells.join(';'))
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

async function downloadXlsx(rows: Value[][], fileName: string) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const header = COLUMNS.map(c => ({ value: c.header, type: String, fontWeight: 'bold' as const }))
  const body = rows.map(row => row.map((v, i) => {
    if (v === null || v === undefined || v === '') return null
    if (v instanceof Date) {
      // Excel tidak punya zona waktu: geser agar yang tampil adalah waktu lokal
      const local = new Date(v.getTime() - v.getTimezoneOffset() * 60_000)
      return { value: local, type: Date, format: COLUMNS[i].dateFormat }
    }
    if (typeof v === 'number') return { value: v, type: Number, format: Number.isInteger(v) ? '#,##0' : '#,##0.00' }
    return { value: v, type: String }
  }))
  await writeXlsxFile([header, ...body], {
    columns: COLUMNS.map(c => ({ width: c.width })),
    stickyRowsCount: 1,
  }).toFile(fileName)
}

export async function exportHistory(data: Pengajuan[], type: ExportFormat) {
  const rows = toRows(data)
  const fileName = `history-pengajuan-${format(new Date(), 'yyyy-MM-dd')}.${type}`
  if (type === 'csv') downloadCsv(rows, fileName)
  else await downloadXlsx(rows, fileName)
}
