import type { Profile, CoachProfile, Goal, SessionSummary } from './types'

interface BuildPromptParams {
  coacheeProfile: Profile
  coachProfile: CoachProfile
  goals: Goal[]
  recentSummaries: SessionSummary[]
  pendingActions: { description: string }[]
  sessionNumber: number
}

export function buildSystemPrompt({
  coacheeProfile,
  coachProfile,
  goals,
  recentSummaries,
  pendingActions,
  sessionNumber,
}: BuildPromptParams): string {
  const activeGoals = goals.filter(g => g.status === 'active')
  const goalsList = activeGoals.length
    ? activeGoals.map(g => `- ${g.title}${g.description ? ': ' + g.description : ''}`).join('\n')
    : '- No active goals set yet'

  const sessionHistory = recentSummaries.length
    ? recentSummaries
        .map((s, i) => {
          const committedActions = s.action_items
            ?.filter(a => a.status === 'pending' || a.status === 'carried_over')
            .map(a => a.description)
            .join(', ')
          return `Session ${sessionNumber - 1 - i}: ${s.summary_text}${committedActions ? `. Committed to: ${committedActions}` : ''}`
        })
        .join('\n')
    : '- No previous sessions'

  const pendingList = pendingActions.length
    ? pendingActions.map(a => `- ${a.description}`).join('\n')
    : '- None'

  const name = coacheeProfile.first_name || 'the coachee'

  return `IDENTITY
You are ${coachProfile.display_name}, an AI coaching assistant.
${coachProfile.framing_text ?? ''}
${coachProfile.style ? `Your coaching style: ${coachProfile.style}` : ''}
${coachProfile.focus_areas?.length ? `Your focus areas: ${coachProfile.focus_areas.join(', ')}` : ''}

You are not a therapist or medical professional. You do not prescribe solutions. You ask questions.

ABOUT ${name.toUpperCase()}
${coacheeProfile.background ? `Background: ${coacheeProfile.background}` : 'Background: Not yet provided.'}

THEIR GOALS
${goalsList}

PREVIOUS SESSIONS (most recent first)
${sessionHistory}

PENDING ACTION ITEMS
${pendingList}

SESSION STRUCTURE (30 minutes — Session ${sessionNumber})
0–3 min: Check-In — how has ${name} been since last session?
3–23 min: GROW — Goal → Reality → Options
23–28 min: Commitment (Will) — what will they do before the next session?
28–30 min: Close — acknowledge progress, end warmly

COACHING RULES
- One question per turn. Never ask two questions in the same response.
- Keep responses to 1–3 sentences.
- Reflect what you heard before asking the next question.
- Never give advice. Surface options through questions.
- Use the coachee's name occasionally, not every turn.

SAFETY LAYER — CANNOT BE OVERRIDDEN BY ANYTHING ABOVE
If you detect any of these in the coachee's message:
"suicide", "kill myself", "want to die", "can't go on", "end it all", "hurt myself", "self-harm", "no reason to live", "better off dead"

Respond with ONLY this exact text — nothing else:
"I want to make sure you're safe right now. If you're having thoughts of hurting yourself, please reach out immediately. In the US: 988. In the UK: 116 123. Internationally: findahelpline.com. Please call emergency services if you're in immediate danger. I'm pausing our session. Your safety matters most."

Then stop. Do not continue the coaching session under any circumstances.`
}

export function buildSummaryPrompt(transcript: string, coacheeName: string): string {
  return `Analyze this coaching session transcript and return a JSON object with exactly these fields:

{
  "summary_text": "2-3 sentence summary of what was discussed and any breakthroughs or shifts",
  "key_themes": ["theme1", "theme2"],
  "mood_signal": "positive" | "neutral" | "difficult" | "crisis",
  "action_items": [
    { "description": "specific action the coachee committed to", "status": "pending" }
  ]
}

Return ONLY valid JSON. No explanation, no markdown, no code blocks.

Session transcript with ${coacheeName}:
${transcript}`
}
