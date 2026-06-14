'use client'

import { useEffect, useState } from 'react'
import type { SessionSummary } from '@/lib/types'

interface Coachee {
  id: string
  first_name: string
  email: string
  intake_complete: boolean
}

interface CoachData {
  coachees: Coachee[]
  summaries: SessionSummary[]
}

export default function CoachPage() {
  const [data, setData] = useState<CoachData | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/coach/dashboard').then(r => r.json()).then(d => {
      setData(d)
      if (d.coachees?.length) setSelected(d.coachees[0].id)
    })
  }, [])

  if (!data) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const selectedSummaries = data.summaries?.filter(s => s.user_id === selected) ?? []
  const selectedCoachee = data.coachees?.find(c => c.id === selected)

  return (
    <div className="min-h-screen bg-stone-950 text-white">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-semibold mb-6">Coach Dashboard</h1>

        {/* Coachee list */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {data.coachees.map(c => (
            <button
              key={c.id}
              onClick={() => setSelected(c.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                selected === c.id
                  ? 'bg-amber-500 text-white'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {c.first_name || c.email}
            </button>
          ))}
        </div>

        {/* Summaries */}
        {selectedCoachee && (
          <>
            <div className="text-stone-400 text-sm mb-4">
              {selectedSummaries.length} session{selectedSummaries.length !== 1 ? 's' : ''} with {selectedCoachee.first_name}
            </div>

            {selectedSummaries.length === 0 ? (
              <div className="bg-stone-900 rounded-2xl p-8 text-center border border-stone-800 text-stone-500">
                No sessions yet.
              </div>
            ) : (
              <div className="space-y-4">
                {selectedSummaries.map((s, i) => (
                  <div key={s.id} className="bg-stone-900 rounded-2xl p-5 border border-stone-800">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-stone-300">
                        Session {selectedSummaries.length - i}
                      </span>
                      <div className="flex items-center gap-2">
                        {s.mood_signal && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            s.mood_signal === 'positive' ? 'bg-green-900 text-green-300' :
                            s.mood_signal === 'difficult' ? 'bg-red-900 text-red-300' :
                            s.mood_signal === 'crisis' ? 'bg-red-600 text-white' :
                            'bg-stone-700 text-stone-300'
                          }`}>
                            {s.mood_signal}
                          </span>
                        )}
                        <span className="text-xs text-stone-500">
                          {new Date(s.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-stone-200 mb-3">{s.summary_text}</p>

                    {s.key_themes?.length ? (
                      <div className="flex gap-1 flex-wrap mb-3">
                        {s.key_themes.map(t => (
                          <span key={t} className="text-xs bg-stone-800 text-stone-400 px-2 py-0.5 rounded">
                            {t}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {s.action_items?.length ? (
                      <div>
                        <p className="text-xs text-stone-500 mb-1">Commitments:</p>
                        <ul className="space-y-1">
                          {s.action_items.map((a, j) => (
                            <li key={j} className="text-xs text-stone-400 flex items-start gap-1">
                              <span className="text-amber-500 mt-0.5">•</span>
                              {a.description}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
