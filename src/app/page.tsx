import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen bg-stone-950 text-white flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <div className="w-16 h-16 bg-amber-500 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
        </div>
        <h1 className="text-3xl font-semibold mb-3">Voice Coach</h1>
        <p className="text-stone-400 mb-8 leading-relaxed">
          Your AI coaching session. Speaks with you. Remembers everything. Picks up where you left off.
        </p>
        <Link
          href="/auth/login"
          className="inline-block bg-amber-500 hover:bg-amber-400 text-white font-semibold px-8 py-3 rounded-2xl transition-colors"
        >
          Sign in to start
        </Link>
      </div>
    </div>
  )
}
