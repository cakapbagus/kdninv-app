// Jadwal pembekuan sistem (WIB, UTC+7)
// Zona waktu wajib ditulis agar server dan browser membaca waktu yang sama
function parseDate(name: string, value: string): Date {
  const date = new Date(value)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(date.getTime())) {
    throw new Error(`${name} tidak valid: "${value}". Contoh: 2027-01-01T00:00:00+07:00`)
  }
  return date
}

export const FREEZE_AT = parseDate('FREEZE_DATE', process.env.FREEZE_DATE || '2027-01-01T00:00:00+07:00')       // mulai fase 2 (read + selesaikan pengajuan lama)
export const HARD_FREEZE_AT = parseDate('HARD_FREEZE_DATE', process.env.HARD_FREEZE_DATE || '2027-04-01T00:00:00+07:00')  // mulai fase 3 (read-only penuh)
export const WARNING_DAYS = 30

export function formatTanggal(date: Date | number): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(date)
}

export type Phase = 'open' | 'limited' | 'frozen'

export function getPhase(now: Date = new Date()): Phase {
  if (now >= HARD_FREEZE_AT) return 'frozen'
  if (now >= FREEZE_AT) return 'limited'
  return 'open'
}

/** Pengajuan lama yang masih boleh diproses pada fase 'limited'. */
export function isEligibleLegacy(createdAt: string | Date, status: string): boolean {
  return new Date(createdAt) < FREEZE_AT && (status === 'pending' || status === 'approved')
}

export function frozenResponseBody(phase: Phase) {
  return {
    error:
      phase === 'frozen'
        ? 'Sistem dibekukan. Hanya mode baca yang tersedia.'
        : `Sistem dibekukan. Hanya pengajuan sebelum ${formatTanggal(FREEZE_AT)} yang bisa diproses.`,
    code: 'SYSTEM_FROZEN',
  }
}
