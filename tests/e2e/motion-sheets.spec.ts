import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// A sheet slides up in 240 ms easing out and down in 180 ms easing in. The suite default is reduced
// motion, so the motion cases opt in; the durations are slowed so a frame can be read.

const plans = [{ id: 'p1', name: 'Push day', desc: '', exercises: [{ id: 'e1', name: 'Bench press', muscleGroup: 'Chest' }] }]

test.beforeEach(async ({ page }) => {
  await page.addInitScript((p) => {
    if (!localStorage.getItem('gym:plans')) localStorage.setItem('gym:plans', JSON.stringify(p))
  }, plans)
})

const openLog = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Log' }).click()
}
const dateButton = (page: Page) => page.getByRole('button', { name: /^Session date: / })
const dateSheet = (page: Page) => page.getByRole('dialog', { name: 'Session date' })
const ghosts = (page: Page) => page.locator('body > .sheet[aria-hidden="true"]')
const slow = (page: Page) => page.addStyleTag({ content: ':root { --motion-sheet-in: 4s; --motion-sheet-out: 4s }' })
/** The vertical offset in px of the element's current (possibly mid-animation) transform. */
const offsetOf = (page: Page, selector: string) =>
  page.evaluate((sel) => new DOMMatrix(getComputedStyle(document.querySelector(sel)!).transform).f, selector)

test.describe('with motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a sheet comes up from below over 240 ms, easing out', async ({ page }) => {
    await openLog(page)
    await dateButton(page).click()
    const sheet = dateSheet(page)
    const anim = await sheet.evaluate((el) => {
      const a = el.getAnimations()[0] as CSSAnimation
      return { name: a.animationName, duration: a.effect!.getTiming().duration, easing: getComputedStyle(el).animationTimingFunction }
    })
    expect(anim).toEqual({ name: 'sheetUp', duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length)).toBe(0)
  })

  test('closing leaves an inert copy sliding down over 180 ms, easing in; the page is live at once', async ({ page }) => {
    await openLog(page)
    await dateButton(page).click()
    await expect(dateSheet(page)).toBeVisible()
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    await slow(page)
    await page.keyboard.press('Escape')
    await expect(dateSheet(page)).toHaveCount(0)
    // Page behind: no scroll lock, not inert, focus back on the opener, while the copy is still on its way down.
    await expect(ghosts(page)).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.classList.contains('sheetOpen'))).toBe(false)
    expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(1)
    await expect(dateButton(page)).toBeFocused()
    // The copy is no dialog and holds no ids.
    expect(await ghosts(page).evaluate((el) => ({ own: el.matches('[role],[id],[aria-modal],[tabindex]'), inside: el.querySelectorAll('[role],[id],[tabindex],[data-autofocus]').length }))).toEqual({ own: false, inside: 0 })
    expect(await page.getByRole('dialog').count()).toBe(0)
    const anim = await ghosts(page).evaluate((el) => {
      const t = el.getAnimations()[0].effect!.getTiming()
      return { easing: t.easing, fill: t.fill }
    })
    expect(anim).toEqual({ easing: 'cubic-bezier(0.55, 0, 0.9, 0.45)', fill: 'forwards' })
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(results.violations.map((v) => v.id)).toEqual([])
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    await expect(ghosts(page)).toHaveCount(0)
  })

  test('the real closing duration is 180 ms', async ({ page }) => {
    await openLog(page)
    await dateButton(page).click()
    // Read when the copy appears: at 180 ms it can be gone before a later locator finds it.
    await page.evaluate(() => {
      ;(window as unknown as { seen: Promise<number> }).seen = new Promise<number>((resolve) => {
        const watch = new MutationObserver(() => {
          const ghost = document.querySelector('body > .sheet[aria-hidden="true"]')
          if (!ghost) return
          watch.disconnect()
          resolve(Number(ghost.getAnimations()[0].effect!.getTiming().duration))
        })
        watch.observe(document.body, { childList: true })
      })
    })
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => (window as unknown as { seen: Promise<number> }).seen)).toBe(180)
  })

  test('closing while opening turns back from where the sheet is', async ({ page }) => {
    await openLog(page)
    await slow(page)
    await dateButton(page).click()
    await expect(dateSheet(page)).toBeVisible()
    await page.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 2000 }))
    const mid = await offsetOf(page, '.sheet')
    expect(mid).toBeGreaterThan(20)
    await page.keyboard.press('Escape')
    await expect(ghosts(page)).toHaveCount(1)
    await page.evaluate(() => document.querySelectorAll('.sheet[aria-hidden]').forEach((el) => el.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0 })))
    expect(await offsetOf(page, '.sheet[aria-hidden="true"]')).toBeCloseTo(mid, 0)
  })

  test('the copy keeps the sheet\'s scroll position', async ({ page }) => {
    await page.addInitScript(() => {
      const many = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, name: `Plan ${i}`, desc: '', exercises: [{ id: `e${i}`, name: 'Bench press', muscleGroup: 'Chest' }] }))
      localStorage.setItem('gym:plans', JSON.stringify(many))
    })
    await openLog(page)
    await slow(page)
    await page.getByRole('button', { name: /^Training plan: / }).click()
    const picker = page.getByRole('dialog', { name: 'Pick a plan' })
    await expect(picker).toBeVisible()
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    const scrolled = await picker.evaluate((el) => {
      el.scrollTop = 300
      return el.scrollTop
    })
    expect(scrolled, 'the picker must scroll for this test to mean anything').toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    await expect(ghosts(page)).toHaveCount(1)
    expect(await ghosts(page).evaluate((el) => el.scrollTop)).toBe(scrolled)
  })

  test('a sheet opened again during the copy comes up on its own', async ({ page }) => {
    await openLog(page)
    await dateButton(page).click()
    await slow(page)
    await page.keyboard.press('Escape')
    await expect(ghosts(page)).toHaveCount(1)
    await dateButton(page).click()
    await expect(dateSheet(page)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(1)
  })
})

test('with reduced motion there is no copy and the sheet is in place at once', async ({ page }) => {
  await openLog(page)
  await dateButton(page).click()
  await expect(dateSheet(page)).toBeVisible()
  expect(await offsetOf(page, '.sheet')).toBe(0)
  await page.keyboard.press('Escape')
  await expect(dateSheet(page)).toHaveCount(0)
  await expect(ghosts(page)).toHaveCount(0)
})
