/**
 * Package-owned invariant companion for `@deepseek-ai/dsh-anchored-standard`.
 * @module @deepseek-ai/dsh-anchored-standard/invariant
 */

/* jscpd:ignore-start */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-anchored-standard'

/** Cordis companion plugin name. */
export const name = 'anchored-standard-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: this plugin owns no event stream or mutable runtime data of its own —
 * it narrows and releases registrations that the tools and system-prompt registries own, and the
 * phase state it keeps is a WeakMap mirror of durable session events.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
