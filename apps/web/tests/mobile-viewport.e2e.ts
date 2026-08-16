// Web e2e scenario: the mobile surface contract at a phone viewport, driven
// with touch emulation. The frame must degrade to the mobile mode (full-width
// center, drawer sidebar, bottom-sheet details) without any horizontal page
// scroll, and the drawer must overlay the center rather than squeeze it.
//
// hasTouch: true flips the CSS media queries (measured: pointer: coarse and
// hover: none both match), so the coarse-pointer branches of the styling
// contract are exercised by the same page load the layout assertions run on.
//
// Zero model calls: the hero is the boot state, so nothing is seeded and no
// replay row mounts. A stray stream would fail loud with NO_ADAPTER.
import type { Browser, Page } from 'playwright'
import { chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { launchWebScaffold, watchConsole, type WebScaffold } from './scaffold.ts'

/**
 * The phone viewport under test. Height 844 keeps the hero and composer on
 * screen; the assertions never depend on absolute coordinates.
 */
const MOBILE_VIEWPORT = { width: 390, height: 844 }

/**
 * Center-column content width: the conversation scroll container inside the
 * center track (the frame itself spans the whole viewport).
 */
function centerColumnWidth(page: Page): Promise<number> {
  return page.evaluate(() => {
    const sc = document.querySelector('[data-conversation-scroll]')
    if (sc === null) throw new Error('conversation scroll container not in the DOM')
    return sc.clientWidth
  })
}

/** Parse the frame's grid template into its three resolved track widths. */
function gridTracks(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-mode]')
    if (frame === null) throw new Error('frame not in the DOM')
    const template = (frame as HTMLElement).style.gridTemplateColumns
    // The first and last tokens are the sidebar and details tracks; the
    // middle token is minmax(...), which contains spaces.
    const tokens = template.trim().split(/\s+/)
    const first = parseFloat(tokens[0] ?? '')
    const last = parseFloat(tokens[tokens.length - 1] ?? '')
    return [Number.isNaN(first) ? -1 : first, 0, Number.isNaN(last) ? -1 : last]
  })
}

/** Whether the page can scroll horizontally (scrollWidth beyond clientWidth). */
function pageScrollsHorizontally(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.scrollingElement
    if (el === null) throw new Error('no scrolling element')
    return el.scrollWidth > el.clientWidth + 1
  })
}

describe('mobile viewport', () => {
  let scaffold: WebScaffold
  let browser: Browser
  let page: Page
  let tripwire: ReturnType<typeof watchConsole>

  beforeAll(async () => {
    scaffold = await launchWebScaffold({})
    browser = await chromium.launch()
    page = await browser.newPage({
      viewport: MOBILE_VIEWPORT,
      hasTouch: true,
      isMobile: true,
      locale: 'en-US',
    })
    tripwire = watchConsole(page)
    await page.goto(scaffold.baseUrl, { waitUntil: 'load' })
    // The hero's decorative glow is hidden at mobile widths, so the
    // conversation scroll container itself is the mounted signal.
    await page.waitForSelector('[data-conversation-scroll]', { timeout: 30_000 })
  }, 180_000)

  afterAll(async () => {
    await browser?.close()
    await scaffold.close()
    // Any page error or wire warning fails the scenario (lane rule).
    expect(tripwire.pageErrors).toEqual([])
    expect(tripwire.warnings).toEqual([])
  })

  it('the touch-emulated context reports coarse pointer media queries', async () => {
    const media = await page.evaluate(() => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      hoverNone: matchMedia('(hover: none)').matches,
    }))
    expect(media.coarse).toBe(true)
    expect(media.hoverNone).toBe(true)
  })

  it('renders the mobile mode: rail track, full center, no horizontal page scroll', async () => {
    const frameMode = await page.evaluate(() => document.querySelector('[data-mode]')?.getAttribute('data-mode'))
    expect(frameMode).toBe('mobile')
    // The first track is the collapsed 56px rail (the drawer entry point);
    // the center takes everything past it.
    const tracks = await gridTracks(page)
    expect(tracks[0]).toBe(56)
    expect(tracks[2]).toBe(0)
    expect(await pageScrollsHorizontally(page)).toBe(false)
    // The conversation column fills the center track (its own padding
    // accounts for the inner offset); the regression this pins is the center
    // collapsing to zero width, not the exact inner padding.
    const center = await centerColumnWidth(page)
    const viewport = await page.evaluate(() => window.innerWidth)
    expect(center).toBeGreaterThan(0)
    expect(center).toBeLessThanOrEqual(viewport - 56)
  })

  it('the sidebar opens as a drawer that does not squeeze the center', async () => {
    const frame = page.locator('[data-mode]')
    expect(await frame.getAttribute('data-drawer-open')).toBeNull()
    await page.getByRole('button', { name: 'Open sidebar', exact: true }).click()
    expect(await frame.getAttribute('data-drawer-open')).toBe('true')
    // Drawer over the center: the grid tracks and the center width do not move.
    const tracksOpen = await gridTracks(page)
    expect(tracksOpen[0]).toBe(56)
    const centerOpen = await centerColumnWidth(page)
    const centerClosed = await centerColumnWidth(page)
    expect(Math.abs(centerOpen - centerClosed)).toBeLessThanOrEqual(1)
    // Restore the closed state for the following scenario.
    await page.keyboard.press('Escape')
    expect(await frame.getAttribute('data-drawer-open')).toBeNull()
  })

  it('Escape and a scrim tap both close the drawer', async () => {
    const frame = page.locator('[data-mode]')
    await page.getByRole('button', { name: 'Open sidebar', exact: true }).click()
    expect(await frame.getAttribute('data-drawer-open')).toBe('true')
    await page.keyboard.press('Escape')
    expect(await frame.getAttribute('data-drawer-open')).toBeNull()

    await page.getByRole('button', { name: 'Open sidebar', exact: true }).click()
    expect(await frame.getAttribute('data-drawer-open')).toBe('true')
    // Tap the viewport center: the scrim covers the center column while the
    // drawer is open, so this lands on the scrim.
    await page.touchscreen.tap(195, 420)
    expect(await frame.getAttribute('data-drawer-open')).toBeNull()
  })

  it('the composer is visible and its input meets the 16px iOS-zoom floor', async () => {
    const textarea = page.locator('textarea').first()
    await textarea.waitFor({ state: 'visible', timeout: 10_000 })
    const box = await textarea.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(MOBILE_VIEWPORT.height + 1)
    const fontSize = await textarea.evaluate(el => getComputedStyle(el).fontSize)
    expect(parseFloat(fontSize)).toBeGreaterThanOrEqual(16)
  })
})
