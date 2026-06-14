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

  // Verify coach role
  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'coach' && profile?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Load all coachees assigned to this coach
  const { data: coachees } = await admin
    .from('profiles')
    .select('id, first_name, email, intake_complete')
    .eq('coach_id', user.id)
    .eq('role', 'coachee')

  if (!coachees?.length) {
    return NextResponse.json({ coachees: [] })
  }

  const coacheeIds = coachees.map(c => c.id)

  // Load summaries only — coaches do NOT see transcripts
  const { data: summaries } = await admin
    .from('session_summaries')
    .select('id, user_id, summary_text, mood_signal, key_themes, action_items, created_at')
    .in('user_id', coacheeIds)
    .order('created_at', { ascending: false })
    .limit(50)

  return NextResponse.json({ coachees, summaries })
}
