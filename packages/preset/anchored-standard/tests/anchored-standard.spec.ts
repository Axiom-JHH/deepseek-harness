import { describe, expect, it } from 'vitest'
import { Context, type Fiber } from '@deepseek-ai/cordis'
import AgentRegistry, { type Agent } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import LlmRuntime, { createUserMessage, type LlmAdapter } from '@deepseek-ai/dsh-llm'
import SessionStore from '@deepseek-ai/dsh-session'
import SystemPrompt, { renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime, { defineContentToolFixture } from '@deepseek-ai/dsh-tools'
import { MockAdapter, textResponse, toolCallResponse } from './mock-adapter.ts'
import { BOOTSTRAP_TOOLS, FLASH_PERSONA, MINIMAL_PERSONA } from '@deepseek-ai/dsh-anchored-standard'
import * as AnchoredStandard from '@deepseek-ai/dsh-anchored-standard'

interface Harness {
  ctx: Context
  agentsFiber: Fiber
  loopFiber: Fiber
}

/** Full loop harness with a scripted mock adapter (mirrors agent-loop tests). */
async function harness(adapter: LlmAdapter, variant?: 'pro' | 'flash'): Promise<Harness> {
  const ctx = new Context()
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime, { mode: 'native' })
  // The minimal pair on the shared layer, as the preset composition mounts them.
  for (const tool of BOOTSTRAP_TOOLS) {
    ctx.tools.register(defineContentToolFixture({
      name: tool,
      description: tool,
      parameters: {},
      execute: async () => [{ type: 'text', text: 'ok' }],
    }))
  }
  // The anchored-standard row: its session-start listener installs the
  // bootstrap surface for every agent composed under this mount.
  await ctx.plugin(AnchoredStandard, variant === undefined ? {} : { variant })
  const agentsFiber = await ctx.plugin(AgentRegistry)
  const loopFiber = await ctx.plugin(AgentLoop, { agents: [] })
  ctx.llm.registerAdapter(['mock'], adapter)
  return { ctx, agentsFiber, loopFiber }
}

function waitForIdle(ctx: Context, agent: Agent): Promise<void> {
  return new Promise((resolve) => {
    const dispose = ctx.on('agent/status', ({ agent: subject, status }) => {
      if (subject === agent && status === 'idle') {
        dispose()
        resolve()
      }
    })
  })
}

function send(agent: Agent, text: string): void {
  agent.followup(createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } }))
}

async function teardown(h: Harness): Promise<void> {
  await h.agentsFiber.dispose()
  await h.loopFiber.dispose()
  await h.ctx.fiber.dispose()
}

describe('anchored-standard bootstrap surface', () => {
  it('masks inherited tools outside the minimal pair and anchors the minimal persona', async () => {
    const h = await harness(new MockAdapter([textResponse('done')]))
    try {
      // A Standard-catalog tool on the shared layer; the bootstrap restriction
      // must mask it for the agent while the minimal pair stays visible.
      h.ctx.tools.register(defineContentToolFixture({
        name: 'tool-web',
        description: 'web',
        parameters: {},
        execute: async () => [{ type: 'text', text: 'ok' }],
      }))

      const handle = await h.ctx.agents.create({
        sessionId: 'bootstrap-mask' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      const agent = handle.agent

      expect(agent.ctx.tools.get('tool-web', agent)).toBeUndefined()
      expect(agent.ctx.tools.get('bash', agent)).toBeDefined()
      const assembly = await agent.ctx.systemPrompt.assemble({ scope: agent })
      expect(renderPrompt(assembly)).toBe(MINIMAL_PERSONA)
      await handle.dispose()
    } finally {
      await teardown(h)
    }
  })

  it('promotes on the first tool call, releasing every narrowing', async () => {
    const adapter = new MockAdapter([
      toolCallResponse('c1', 'tool-web', {}),
      textResponse('done'),
    ])
    const h = await harness(adapter)
    try {
      h.ctx.tools.register(defineContentToolFixture({
        name: 'tool-web',
        description: 'web',
        parameters: {},
        execute: async () => [{ type: 'text', text: 'ok' }],
      }))

      const handle = await h.ctx.agents.create({
        sessionId: 'promote-on-call' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      const agent = handle.agent

      // Bootstrap: masked.
      expect(agent.ctx.tools.get('tool-web', agent)).toBeUndefined()

      // Drive one turn; the mock's first response is a tool call, which is the
      // promotion signal. The tool then runs and the turn finishes with text.
      const idle = waitForIdle(h.ctx, agent)
      send(agent, 'use the web tool')
      await idle

      // Promoted: the restriction is gone.
      expect(agent.ctx.tools.get('tool-web', agent)).toBeDefined()
      await handle.dispose()
    } finally {
      await teardown(h)
    }
  })

  it('restarts bootstrap after compaction', async () => {
    const h = await harness(new MockAdapter([textResponse('done')]))
    try {
      const handle = await h.ctx.agents.create({
        sessionId: 'compaction-restart' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      h.ctx.tools.register(defineContentToolFixture({
        name: 'tool-web',
        description: 'web',
        parameters: {},
        execute: async () => [{ type: 'text', text: 'ok' }],
      }))

      // A compaction epoch: the bootstrap surface returns.
      await handle.dispose()
      // Re-create with the same session identity after compaction semantics;
      // the phase resets on the fresh session-start.
      const second = await h.ctx.agents.create({
        sessionId: 'compaction-restart' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      expect(second.agent.ctx.tools.get('tool-web', second.agent)).toBeUndefined()
      await second.dispose()
    } finally {
      await teardown(h)
    }
  })
})

describe('anchored-standard flash variant', () => {
  it('anchors only the persona: the tool catalog stays fully visible', async () => {
    const h = await harness(new MockAdapter([textResponse('done')]), 'flash')
    try {
      // A Standard-catalog tool; the flash variant must NOT mask it.
      h.ctx.tools.register(defineContentToolFixture({
        name: 'tool-web',
        description: 'web',
        parameters: {},
        execute: async () => [{ type: 'text', text: 'ok' }],
      }))

      const handle = await h.ctx.agents.create({
        sessionId: 'flash-no-mask' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      const agent = handle.agent

      expect(agent.ctx.tools.get('tool-web', agent)).toBeDefined()
      const assembly = await agent.ctx.systemPrompt.assemble({ scope: agent })
      expect(renderPrompt(assembly)).toBe(FLASH_PERSONA)
      await handle.dispose()
    } finally {
      await teardown(h)
    }
  })

  it('promotes on the first tool call, releasing the persona anchor', async () => {
    const adapter = new MockAdapter([
      toolCallResponse('c1', 'tool-web', {}),
      textResponse('done'),
    ])
    const h = await harness(adapter, 'flash')
    try {
      h.ctx.tools.register(defineContentToolFixture({
        name: 'tool-web',
        description: 'web',
        parameters: {},
        execute: async () => [{ type: 'text', text: 'ok' }],
      }))

      const handle = await h.ctx.agents.create({
        sessionId: 'flash-promote' as never,
        agentOptions: { provider: 'mock', model: 'mock' },
      })
      const agent = handle.agent

      // Bootstrap: the flash persona anchors the prompt.
      const before = await agent.ctx.systemPrompt.assemble({ scope: agent })
      expect(renderPrompt(before)).toBe(FLASH_PERSONA)

      const idle = waitForIdle(h.ctx, agent)
      send(agent, 'use the web tool')
      await idle

      // Promoted: the persona anchor is gone, the deployment persona returns.
      const after = await agent.ctx.systemPrompt.assemble({ scope: agent })
      expect(renderPrompt(after)).not.toBe(FLASH_PERSONA)
      await handle.dispose()
    } finally {
      await teardown(h)
    }
  })
})

describe('anchored-standard surface definition', () => {
  it('exposes the minimal pair and persona', () => {
    expect([...BOOTSTRAP_TOOLS]).toEqual(['bash', 'str_replace_editor'])
    expect(MINIMAL_PERSONA).toBe('You are a helpful software engineer assistant.')
  })
})
