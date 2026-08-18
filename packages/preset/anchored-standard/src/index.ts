/**
 * Anchored-standard two-phase preset: bootstrap a session on a narrow
 * surface, then promote to the full Standard catalog after the first
 * durable assistant message or tool call.
 *
 * Two measured variants (see the package README and the exploration Agent
 * Note for the evidence):
 *
 * - `pro` (default): the Minimal surface — restrict inherited tools to the
 *   two-tool RL pair, anchor the official one-line persona, suppress runtime
 *   context. V4 Pro conditions strongly on the first-request tool schema.
 * - `flash`: persona-only anchor — V4 Flash is catalog-immune (the tool
 *   restriction is inert on it), so only the persona section is anchored.
 *   The persona is the measured w7 weak-routing text (classify + recall +
 *   anti-runaway + deep-then-produce convergence) from dsh-routing-suite's
 *   router-core (MIT).
 *
 * The preset composition mounts the full Standard rows plus this plugin;
 * the plugin narrows each agent's visible surface at session start and
 * releases the narrowing on the first promotion signal, so one standing
 * mount serves both phases. Phase state is derived from durable session
 * events, so resume and reload preserve it.
 * @module @deepseek-ai/dsh-anchored-standard
 */

import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tools'
// Type-only: the compaction plugin merges `compaction/start` into
// SessionEventMap; this row listens for it without depending on the plugin.
import type {} from '@deepseek-ai/dsh-compaction/types'

/** The two tools the `pro` bootstrap phase exposes, matching the official minimal preset. */
export const BOOTSTRAP_TOOLS = ['bash', 'str_replace_editor'] as const

/** The official minimal persona, byte-stable. */
export const MINIMAL_PERSONA = 'You are a helpful software engineer assistant.'

/**
 * The `flash` variant's persona: the measured w7 weak-routing text from
 * dsh-routing-suite (router-core.mjs, MIT). Flash self-routes best from a
 * weak persona (P8-Flash: discrimination +4.0..+4.7 vs Pro's +2.3..+3.3);
 * the recall/anti-runaway anchors and the deep-then-produce convergence
 * sentence are the components that keep single-task completion at 100%
 * (P10/P23) instead of starving the reasoning budget.
 */
export const FLASH_PERSONA = [
  'You are a helpful assistant.',
  'Before acting, decide the task type (build or fix) and adopt the matching style: build → hands-on production; fix → inspect-and-plan.',
  'Before acting, briefly review what you have already done in this session and continue from where you left off; do not repeat completed steps. Do not run environment checks (echo, whoami, uname, node --version, date) or exhaustive grep/glob scans.',
  'Think deeply first, then produce.',
].join('\n')

/** Which bootstrap surface an agent gets. */
export type Variant = 'pro' | 'flash'

/** Cordis plugin name. */
export const name = 'anchored-standard'

/** No injects: every seam used is an event or a scoped registry call through agent.ctx. */
export const inject = [] as const

/** Plugin config. */
export interface Config {
  /** Which bootstrap surface to install. Default `pro`. */
  variant?: Variant
}

/** Runtime schema for the anchored-standard row. */
export const Config: z<Config> = z.object({
  variant: z.union(['pro', 'flash']).default('pro'),
})

interface PhaseState {
  /** The agent-scoped disposers that keep the bootstrap surface in place. */
  disposeBootstrap: (() => void) | undefined
  /** Whether this agent has promoted (derived from durable events). */
  promoted: boolean
}

const phases = new WeakMap<Agent, PhaseState>()

function stateFor(agent: Agent): PhaseState {
  let state = phases.get(agent)
  if (state === undefined) {
    state = { disposeBootstrap: undefined, promoted: false }
    phases.set(agent, state)
  }
  return state
}

/**
 * Install the bootstrap surface on one agent scope.
 *
 * `pro`: restrict inherited tools to the minimal pair, register the
 * complete minimal persona, and suppress runtime-context snapshots.
 * `flash`: anchor only the persona (V4 Flash is catalog-immune, so the
 * tool restriction and context suppression are inert on it — see the
 * dsh-routing-suite dual-model matrix).
 *
 * Every registration is scope-owned and returns its exact disposer.
 * @param agent - the agent whose scope receives the bootstrap surface.
 * @param variant - which surface to install.
 * @returns the composite disposer that releases all narrowings.
 */
export function installBootstrap(agent: Agent, variant: Variant = 'pro'): () => void {
  const disposers: (() => void)[] = []
  if (variant === 'pro') {
    disposers.push(agent.ctx.tools.restrict({ allow: [...BOOTSTRAP_TOOLS] }))
    disposers.push(agent.ctx.systemPrompt.suppressRuntimeContext())
  }
  disposers.push(agent.ctx.systemPrompt.section({
    name: 'anchored-standard:bootstrap-persona',
    order: 0,
    text: variant === 'flash' ? FLASH_PERSONA : MINIMAL_PERSONA,
    complete: true,
  }))
  return () => {
    for (const dispose of disposers) dispose()
  }
}

/**
 * Promote one agent: release the bootstrap narrowings; the standing preset
 * rows (full Standard catalog and persona) are already mounted, so disposal
 * is the whole promotion.
 * @param agent - the agent to promote.
 */
export function promote(agent: Agent): void {
  const state = stateFor(agent)
  if (state.promoted) return
  state.promoted = true
  state.disposeBootstrap?.()
  state.disposeBootstrap = undefined
}

/** Cordis plugin apply. */
export function apply(ctx: Context, config: Config): void {
  const variant = config.variant ?? 'pro'
  // Session start fires after setup and before the first prompt assembly, so
  // the bootstrap surface lands ahead of request #1 (agent factory contract:
  // "emits agent/session-start, and only then starts the loop"). The listener
  // lives on the plugin's (global/preset) context, so every agent composed
  // under the mount is narrowed; per-agent listeners are installed on the
  // agent scope, where scope-filtered dispatch delivers only that session's
  // events.
  ctx.on('agent/session-start', ({ agent }) => {
    const state = stateFor(agent)
    if (state.promoted) return
    state.disposeBootstrap = installBootstrap(agent, variant)
    // The first durable assistant message or tool call promotes.
    agent.ctx.on('session/event', (_session, event) => {
      if (event.type === 'assistant/message' || event.type === 'tool/call') {
        promote(agent)
      }
    })
    // A compaction epoch restarts the bootstrap until a new signal.
    agent.ctx.on('session/event', (_session, event) => {
      if (event.type === 'compaction/start') {
        const current = stateFor(agent)
        current.promoted = false
        current.disposeBootstrap?.()
        current.disposeBootstrap = installBootstrap(agent, variant)
      }
    })
  })
  // Clear per-agent state when the agent leaves.
  ctx.on('agent/disposed', ({ agent }) => {
    phases.delete(agent)
  })
}
