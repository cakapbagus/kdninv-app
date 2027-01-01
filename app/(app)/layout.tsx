import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { sql } from '@/lib/db'
import Sidebar from '@/components/Sidebar'
import type { Profile } from '@/types'
import FreezeBanner from '@/components/FreezeBanner'
import NewSiteBanner from '@/components/NewSiteBanner'
import { FREEZE_AT, HARD_FREEZE_AT, WARNING_DAYS, getPhase } from '@/lib/freeze'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const rows = await sql`
    SELECT id, username, full_name, role, created_at, updated_at
    FROM users WHERE id = ${session.sub}
  `
  const profile = rows[0] as Profile | undefined
  if (!profile) redirect('/login')

  const nowDate = new Date()
  let pendingLegacy = 0
  if (getPhase(nowDate) === 'limited') {
    const c = await sql`
      SELECT COUNT(*)::int AS n FROM pengajuan
      WHERE status IN ('pending', 'approved') AND created_at < ${FREEZE_AT.toISOString()}
    `
    pendingLegacy = c[0]?.n ?? 0
  }

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-page)' }}>
      <Sidebar profile={profile} />
      <main className="flex-1 pt-16 lg:pt-0 min-h-screen overflow-x-hidden">
        <NewSiteBanner variant="banner" />
        <FreezeBanner
          serverNow={nowDate.getTime()}
          freezeAt={FREEZE_AT.getTime()}
          hardFreezeAt={HARD_FREEZE_AT.getTime()}
          warningDays={WARNING_DAYS}
          pendingLegacy={pendingLegacy}
        />
        <div className="px-5 py-1 sm:py-7 sm:px-7 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
