import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  const [{ data: profile }, { data: goals }, { data: sessions }, { data: pendingActions }] =
    await Promise.all([
      admin.from('profiles').select('*').eq('id', user.id).single(),
      admin.from('goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      admin
        .from('sessions')
        .select('id, session_number, started_at, ended_at')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(10),
      admin
        .from('action_items')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
    ])

  return NextResponse.json({ profile, goals, sessions, pendingActions })
}
