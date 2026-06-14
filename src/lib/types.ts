export interface Profile {
  id: string
  email: string
  first_name: string
  background: string | null
  role: 'coachee' | 'coach' | 'admin'
  coach_id: string | null
  intake_complete: boolean
  created_at: string
}

export interface CoachProfile {
  coach_id: string
  display_name: string
  style: string | null
  focus_areas: string[] | null
  framing_text: string | null
  voice_id: string | null
  created_at: string
}

export interface Goal {
  id: string
  user_id: string
  title: string
  description: string | null
  status: 'active' | 'completed' | 'paused'
  created_at: string
}

export interface Session {
  id: string
  user_id: string
  coach_id: string
  session_number: number
  started_at: string
  ended_at: string | null
  crisis_flagged: boolean
  vapi_call_id: string | null
  system_prompt: string | null
}

export interface ActionItem {
  description: string
  status: 'pending' | 'completed' | 'carried_over'
}

export interface SessionSummary {
  id: string
  session_id: string
  user_id: string
  summary_text: string
  action_items: ActionItem[]
  mood_signal: 'positive' | 'neutral' | 'difficult' | 'crisis' | null
  key_themes: string[] | null
  created_at: string
}
