import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildSystemPrompt } from '@/lib/grow-prompt'
import { NextResponse } from 'next/server'

export async function POST() {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  // Load coachee profile
  const { data: profile } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  if (!profile.coach_id) {
    return NextResponse.json({ error: 'No coach assigned' }, { status: 400 })
  }

  // Load coach profile
  const { data: coachProfile } = await admin
    .from('coach_profiles')
    .select('*')
    .eq('coach_id', profile.coach_id)
    .single()

  if (!coachProfile) {
    return NextResponse.json({ error: 'Coach profile not found' }, { status: 404 })
  }

  // Load active goals
  const { data: goals } = await admin
    .from('goals')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  // Load last 5 session summaries
  const { data: recentSummaries } = await admin
    .from('session_summaries')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5)

  // Load pending action items
  const { data: pendingActions } = await admin
    .from('action_items')
    .select('description')
    .eq('user_id', user.id)
    .eq('status', 'pending')

  // Get session number
  const { count: sessionCount } = await admin
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)

  const sessionNumber = (sessionCount ?? 0) + 1

  // Build system prompt
  const systemPrompt = buildSystemPrompt({
    coacheeProfile: profile,
    coachProfile,
    goals: goals ?? [],
    recentSummaries: recentSummaries ?? [],
    pendingActions: pendingActions ?? [],
    sessionNumber,
  })

  // Create session record
  const { data: session, error: sessionError } = await admin
    .from('sessions')
    .insert({
      user_id: user.id,
      coach_id: profile.coach_id,
      session_number: sessionNumber,
      system_prompt: systemPrompt,
    })
    .select('id')
    .single()

  if (sessionError || !session) {
    return NextResponse.json({ error: 'Failed to create session' }, { status: 500 })
  }

  return NextResponse.json({
    sessionId: session.id,
    assistantId: process.env.VAPI_ASSISTANT_ID,
    sessionNumber,
    coacheeName: profile.first_name,
    coachName: coachProfile.display_name,
  })
}
