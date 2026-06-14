import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { messages, call } = body

  const sessionId = call?.metadata?.sessionId as string | undefined

  // Load system prompt from session
  let systemPrompt = 'You are a professional coach. Listen carefully and ask one focused question at a time.'

  if (sessionId) {
    const supabase = createAdminClient()
    const { data: session } = await supabase
      .from('sessions')
      .select('system_prompt, vapi_call_id')
      .eq('id', sessionId)
      .single()

    if (session?.system_prompt) {
      systemPrompt = session.system_prompt
    }

    // Store the vapi call ID on first turn
    if (call?.id && !session?.vapi_call_id) {
      await supabase
        .from('sessions')
        .update({ vapi_call_id: call.id })
        .eq('id', sessionId)
    }
  }

  // Strip any system messages Vapi may have forwarded; we inject our own
  const userMessages = (messages as { role: string; content: string }[]).filter(
    m => m.role !== 'system'
  )

  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const anthropicStream = anthropic.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 300,
          system: systemPrompt,
          messages: userMessages.map(m => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
        })

        for await (const event of anthropicStream) {
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            const chunk = {
              id: 'chatcmpl-' + Date.now(),
              object: 'chat.completion.chunk',
              choices: [
                {
                  index: 0,
                  delta: { content: event.delta.text },
                  finish_reason: null,
                },
              ],
            }
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
          }
        }

        const doneChunk = {
          id: 'chatcmpl-' + Date.now(),
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(doneChunk)}\n\n`))
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      } catch (err) {
        console.error('LLM stream error:', err)
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
}
