import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '@/lib/supabase/admin'
import { Resend } from 'resend'
import { buildSummaryPrompt } from '@/lib/grow-prompt'
import { NextRequest, NextResponse } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  // Verify webhook secret
  const secret = req.headers.get('x-vapi-secret')
  if (secret !== process.env.VAPI_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { message } = body

  if (message?.type !== 'end-of-call-report') {
    return NextResponse.json({ ok: true })
  }

  const vapiCallId = message.call?.id as string | undefined
  const transcript = message.transcript as string | undefined

  if (!vapiCallId || !transcript) {
    return NextResponse.json({ ok: true })
  }

  const supabase = createAdminClient()

  // Find session by vapi call ID
  const { data: session } = await supabase
    .from('sessions')
    .select('id, user_id, session_number')
    .eq('vapi_call_id', vapiCallId)
    .single()

  if (!session) {
    console.error('No session found for vapi_call_id:', vapiCallId)
    return NextResponse.json({ ok: true })
  }

  // Get coachee name for the summary prompt
  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, email')
    .eq('id', session.user_id)
    .single()

  const coacheeName = profile?.first_name ?? 'the coachee'

  // Generate structured summary with Claude
  let summaryData = {
    summary_text: 'Session completed.',
    key_themes: [] as string[],
    mood_signal: 'neutral' as string,
    action_items: [] as { description: string; status: string }[],
  }

  try {
    const summaryResponse = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: buildSummaryPrompt(transcript, coacheeName),
        },
      ],
    })

    const rawText = summaryResponse.content[0].type === 'text'
      ? summaryResponse.content[0].text
      : ''

    summaryData = JSON.parse(rawText)
  } catch (err) {
    console.error('Summary generation failed:', err)
  }

  // Store summary
  await supabase.from('session_summaries').insert({
    session_id: session.id,
    user_id: session.user_id,
    summary_text: summaryData.summary_text,
    action_items: summaryData.action_items,
    mood_signal: summaryData.mood_signal,
    key_themes: summaryData.key_themes,
  })

  // Store action items separately for tracking
  if (summaryData.action_items.length > 0) {
    await supabase.from('action_items').insert(
      summaryData.action_items.map((item: { description: string }) => ({
        session_id: session.id,
        user_id: session.user_id,
        description: item.description,
        status: 'pending',
      }))
    )
  }

  // Mark session as ended
  await supabase
    .from('sessions')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', session.id)

  // Send summary email
  const resend = new Resend(process.env.RESEND_API_KEY)
  if (profile?.email) {
    const actionItemsHtml = summaryData.action_items.length
      ? `<h3>Your commitments from this session:</h3><ul>${summaryData.action_items
          .map((a: { description: string }) => `<li>${a.description}</li>`)
          .join('')}</ul>`
      : ''

    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL!,
      to: profile.email,
      subject: `Session ${session.session_number} Summary`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Your Coaching Session Summary</h2>
          <p>${summaryData.summary_text}</p>
          ${actionItemsHtml}
          ${summaryData.key_themes.length ? `<p><strong>Themes explored:</strong> ${summaryData.key_themes.join(', ')}</p>` : ''}
          <hr />
          <p style="color: #666; font-size: 14px;">See you at your next session.</p>
        </div>
      `,
    })
  }

  return NextResponse.json({ ok: true })
}
