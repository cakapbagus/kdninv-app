'use client'

import { useEffect, useState } from 'react'
import { formatTanggal } from '@/lib/freeze'

interface Props {
  serverNow: number
  freezeAt: number
  hardFreezeAt: number
  warningDays: number
  pendingLegacy: number
}

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  }
}

export default function FreezeBanner({ serverNow, freezeAt, hardFreezeAt, warningDays, pendingLegacy }: Props) {
  // Offset dari jam server, agar mengubah jam perangkat tidak berpengaruh
  const [offset] = useState(() => serverNow - Date.now())
  const [now, setNow] = useState(serverNow)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset), 1000)
    return () => clearInterval(t)
  }, [offset])

  let text: string
  let urgent = false

  if (now >= hardFreezeAt) {
    text = 'Sistem dibekukan: hanya mode baca.'
    urgent = true
  } else if (now >= freezeAt) {
    const t = split(hardFreezeAt - now)
    urgent = t.d < 7
    text = `Mode baca saja. ${pendingLegacy} pengajuan lama masih bisa diselesaikan sampai ${formatTanggal(hardFreezeAt - 1)} (${t.d}h ${t.h}j ${t.m}m ${t.s}d lagi).`
  } else if (freezeAt - now <= warningDays * 86400000) {
    const t = split(freezeAt - now)
    urgent = t.d < 7
    text = `Sistem akan dibekukan pada ${formatTanggal(freezeAt)}: ${t.d}h ${t.h}j ${t.m}m ${t.s}d lagi. Setelah itu hanya bisa baca dan menarik data.`
  } else {
    return null
  }

  return (
    <div
      role="status"
      className="px-5 py-2 text-sm font-medium text-white text-center"
      style={{ background: urgent ? '#dc2626' : '#d97706' }}
    >
      {text}
    </div>
  )
}
