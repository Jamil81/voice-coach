'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Goal, Session } from '@/lib/types'

interface DashboardData {
  profile: { first_name: string; intake_complete: boolean }
  goals: Goal[]
  sessions: Session[]
  pendingActions: { description: string }[]
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)

  useEffect(() => {
    fetch('/api/dashboard').then(r => r.json()).then(setData)
  }, [])

  if (!data) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const { profile, goals, sessions, pendingActions } = data
  const activeGoals = goals.filter(g => g.status === 'active')
  const completedSessions = sessions.filter(s => s.ended_at)

  return (
    <div className="min-h-screen bg-stone-950 text-white">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold">
              Hey, {profile.first_name || 'there'}.
            </h1>
            <p className="text-stone-400 text-sm mt-0.5">Ready for your session?</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-amber-500">{completedSessions.length}</div>
            <div className="text-xs text-stone-500">sessions done</div>
          </div>
        </div>

        {/* Start session */}
        <Link
          href="/session"
          className="block w-full bg-amber-500 hover:bg-amber-400 text-white text-center font-semibold py-4 rounded-2xl mb-6 transition-colors"
        >
          Start Session
        </Link>

        {/* Pending actions */}
        {pendingActions.length > 0 && (
          <div className="bg-stone-900 rounded-2xl p-5 mb-4 border border-stone-800">
            <h2 className="text-sm font-medium text-stone-400 mb-3">From your last session</h2>
            <ul className="space-y-2">
              {pendingActions.map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className="text-amber-500 mt-0.5">•</span>
                  <span className="text-stone-200">{a.description}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Goals */}
        <div className="bg-stone-900 rounded-2xl p-5 border border-stone-800">
          <h2 className="text-sm font-medium text-stone-400 mb-3">
            Active goals ({activeGoals.length})
          </h2>
          {activeGoals.length === 0 ? (
            <p className="text-stone-500 text-sm">No goals yet. Your coach will help you set them.</p>
          ) : (
            <ul className="space-y-2">
              {activeGoals.map(goal => (
                <li key={goal.id} className="text-sm text-stone-200">
                  <span className="text-amber-500 mr-2">→</span>
                  {goal.title}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
