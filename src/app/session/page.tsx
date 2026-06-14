'use client'

import { useState, useEffect, useRef } from 'react'
import Vapi from '@vapi-ai/web'
import { useRouter } from 'next/navigation'

type CallStatus = 'idle' | 'connecting' | 'active' | 'ending'

export default function SessionPage() {
  const [status, setStatus] = useState<CallStatus>('idle')
  const [transcript, setTranscript] = useState<{ role: string; text: string }[]>([])
  const [sessionInfo, setSessionInfo] = useState<{ sessionNumber: number; coachName: string } | null>(null)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const vapiRef = useRef<InstanceType<typeof Vapi> | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const transcriptRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    return () => {
      vapiRef.current?.stop()
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [transcript])

  async function startSession() {
    setStatus('connecting')
    setError('')

    try {
      const res = await fetch('/api/sessions/start', { method: 'POST' })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Failed to start session')

      setSessionInfo({ sessionNumber: data.sessionNumber, coachName: data.coachName })

      const vapi = new Vapi(process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY!)
      vapiRef.current = vapi

      vapi.on('call-start', () => {
        setStatus('active')
        timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000)
      })

      vapi.on('call-end', () => {
        setStatus('idle')
        if (timerRef.current) clearInterval(timerRef.current)
        router.push('/dashboard')
      })

      vapi.on('message', (msg: { type: string; role?: string; transcript?: string }) => {
        if (msg.type === 'transcript' && msg.transcript) {
          setTranscript(prev => [...prev, { role: msg.role ?? 'unknown', text: msg.transcript! }])
        }
      })

      vapi.on('error', (err: unknown) => {
        console.error('Vapi error:', err)
        setError('Connection issue. Please try again.')
        setStatus('idle')
        if (timerRef.current) clearInterval(timerRef.current)
      })

      await vapi.start(data.assistantId, {
        metadata: { sessionId: data.sessionId },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setStatus('idle')
    }
  }

  async function endSession() {
    setStatus('ending')
    vapiRef.current?.stop()
  }

  const minutes = Math.floor(elapsed / 60)
  const seconds = elapsed % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="min-h-screen bg-stone-950 text-white flex flex-col">
      <div className="max-w-xl mx-auto w-full px-4 py-8 flex flex-col flex-1">
        {/* Header */}
        <div className="text-center mb-8">
          {sessionInfo ? (
            <>
              <p className="text-stone-400 text-sm">Session {sessionInfo.sessionNumber} with</p>
              <h1 className="text-xl font-semibold">{sessionInfo.coachName}</h1>
            </>
          ) : (
            <h1 className="text-xl font-semibold">Your Coaching Session</h1>
          )}
        </div>

        {/* Session orb */}
        <div className="flex flex-col items-center justify-center flex-1">
          <div
            className={`w-40 h-40 rounded-full flex items-center justify-center mb-8 transition-all duration-500 ${
              status === 'active'
                ? 'bg-amber-500 shadow-[0_0_60px_rgba(245,158,11,0.4)] animate-pulse'
                : status === 'connecting'
                ? 'bg-stone-700 animate-pulse'
                : 'bg-stone-800'
            }`}
          >
            {status === 'active' ? (
              <div className="text-center">
                <div className="text-2xl font-mono font-bold">{timeStr}</div>
                <div className="text-xs text-amber-200 mt-1">listening</div>
              </div>
            ) : (
              <svg className="w-12 h-12 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            )}
          </div>

          {error && (
            <p className="text-red-400 text-sm text-center mb-4">{error}</p>
          )}

          {status === 'idle' && (
            <button
              onClick={startSession}
              className="bg-amber-500 hover:bg-amber-400 text-white font-semibold px-10 py-3 rounded-2xl transition-colors"
            >
              Start Session
            </button>
          )}

          {status === 'connecting' && (
            <p className="text-stone-400 text-sm">Connecting...</p>
          )}

          {status === 'active' && (
            <button
              onClick={endSession}
              className="bg-stone-800 hover:bg-stone-700 text-stone-300 font-medium px-10 py-3 rounded-2xl transition-colors border border-stone-700"
            >
              End Session
            </button>
          )}

          {status === 'ending' && (
            <p className="text-stone-400 text-sm">Wrapping up your session...</p>
          )}
        </div>

        {/* Live transcript */}
        {transcript.length > 0 && (
          <div
            ref={transcriptRef}
            className="bg-stone-900 rounded-2xl p-4 mt-6 max-h-48 overflow-y-auto border border-stone-800"
          >
            {transcript.map((line, i) => (
              <div key={i} className={`text-sm mb-2 ${line.role === 'assistant' ? 'text-amber-300' : 'text-stone-200'}`}>
                <span className="text-xs text-stone-500 mr-1">
                  {line.role === 'assistant' ? 'Coach:' : 'You:'}
                </span>
                {line.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
