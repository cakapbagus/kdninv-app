import { ExternalLink, Sparkles } from 'lucide-react'
import { ACCENT, NEW_BUDGETING_LABEL, NEW_BUDGETING_URL } from '@/lib/constants'

interface NewSiteBannerProps {
  variant?: 'banner' | 'card'
}

export default function NewSiteBanner({ variant = 'banner' }: NewSiteBannerProps) {
  if (!NEW_BUDGETING_URL) return null

  if (variant === 'card') {
    return (
      <div
        className="rounded-2xl p-4 mb-5 animate-fadeInUp"
        style={{
          background: 'rgba(65, 68, 233, 0.08)',
          border: '1px solid rgba(65, 68, 233, 0.25)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: ACCENT }}
          >
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'var(--text-1)' }}>
              Site Anggaran Baru Tersedia
            </p>
            <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-3)' }}>
              Silakan mulai beralih menggunakan site anggaran baru untuk pengajuan ke depan.
            </p>
            <a
              href={NEW_BUDGETING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold !text-white transition-opacity hover:opacity-90"
              style={{ background: ACCENT }}
            >
              <span>Buka {NEW_BUDGETING_LABEL}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label="Informasi site anggaran baru"
      className="px-4 py-2.5 text-xs sm:text-sm font-medium text-white flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center"
      style={{ background: ACCENT }}
    >
      <span className="inline-flex items-center gap-1.5">
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>Site anggaran baru sudah tersedia. Silakan mulai beralih ke</span>
      </span>
      <a
        href={NEW_BUDGETING_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 underline underline-offset-2 font-semibold !text-white hover:opacity-90"
      >
        <span>{NEW_BUDGETING_LABEL}</span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
      </a>
    </div>
  )
}
