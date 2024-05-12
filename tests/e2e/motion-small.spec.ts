import { expect, test, type Locator, type Page } from '@playwright/test'
import { logSet } from './log-set'

// A set's tick fills from the left in 150 ms, a toast rises and fades in over 150 ms and out over
// 120 ms, and a removed row folds away in 180 ms. The suite default is reduced motion, so the motion
// cases opt in; durations are slowed where a frame has to be read.

const plan = {
  id: 'p1',
  name: 'Push day',
  desc: '',
  exercises: [
    { id: 'e1', name: 'Bench press', muscleGroup: 'Chest' },
    { id: 'e2', name: 'Overhead press', muscleGroup: 'Shoulders' },
  ],
}
const slow = (page: Page) =>
  page.addStyleTag({ content: ':root { --motion-tick: 4s; --motion-toast-in: 4s; --motion-toast-out: 4s; --motion-fold: 4s }' })

const startSession = async (page: Page) => {
  await page.addInitScript((p) => {
    if (!localStorage.getItem('gym:plans')) localStorage.setItem('gym:plans', JSON.stringify([p]))
  }, plan)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Push day' }).click()
}
const scaleOf = (page: Page, selector: string) =>
  page.evaluate((sel) => new DOMMatrix(getComputedStyle(document.querySelector(sel)!, '::before').transform).a, selector)

const openForm = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create New' }).click()
  await page.getByLabel('Exercise 1 name').fill('Row')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByLabel('Exercise 2 name').fill('Curl')
}

// What the selected, switched-on and error states look like, control by control.
const looks = (row: Locator) =>
  row.evaluate((el) =>
    Array.from(el.querySelectorAll('.segmented__segment, .switch__track, .switch__thumb, .switch__state, .exerciseNameInput'), (n) => {
      const css = getComputedStyle(n)
      return [n.textContent, css.backgroundColor, css.color, css.borderTopColor, css.borderBottomColor, css.transform].join(' | ')
    }),
  )

test.describe('with motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a set logged on the exercise screen fills its tick when the list returns', async ({ page }) => {
    await startSession(page)
    await page.getByRole('button', { name: /^Bench press/ }).click()
    await logSet(page, '60', '8')
    await slow(page)
    await page.getByRole('button', { name: 'All exercises' }).click()
    const tick = page.locator('.set-ticks__tick--fill')
    await expect(tick).toHaveCount(1)
    expect(await scaleOf(page, '.set-ticks__tick--fill')).toBeLessThan(1)
    await expect(page.getByRole('img', { name: /^1 of \d+ sets done/ })).toBeVisible()
  })

  test('ticks already done when the list shows do not animate', async ({ page }) => {
    await startSession(page)
    await page.getByRole('button', { name: /^Bench press/ }).click()
    await logSet(page, '60', '8')
    await page.getByRole('button', { name: 'All exercises' }).click()
    await page.getByRole('button', { name: /^Overhead press/ }).click()
    await page.getByRole('button', { name: 'All exercises' }).click()
    await expect(page.locator('.set-ticks__tick--fill')).toHaveCount(0)
  })

  test('a toast rises 16 px while fading in, and a copy fades out when it goes', async ({ page }) => {
    await openForm(page)
    await slow(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    const toast = page.getByRole('status').filter({ hasText: 'Exercise 2 removed' })
    await expect(toast).toBeVisible()
    const matrix = await toast.evaluate((el) => {
      const css = getComputedStyle(el)
      return { opacity: Number(css.opacity), y: new DOMMatrix(css.transform).f }
    })
    expect(matrix.opacity).toBeLessThan(1)
    expect(matrix.y).toBeGreaterThan(0)
    expect(matrix.y).toBeLessThanOrEqual(16)
    // Once up, it stands at least --space-3 (12 px) above Save plan.
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    await expect(page.locator('.createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0)
    const [pill, save] = [(await toast.boundingBox())!, (await page.getByRole('button', { name: 'Save plan' }).boundingBox())!]
    expect(save.y - (pill.y + pill.height)).toBeGreaterThanOrEqual(11.9)

    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(toast).toHaveCount(0)
    const ghost = page.locator('body > .toast[aria-hidden="true"]')
    await expect(ghost).toHaveCount(1)
    await expect(ghost.getByRole('button')).toHaveCount(0)
    // It fades where the toast stood, though the restored row has moved the Save bar by then.
    expect(Math.abs((await ghost.boundingBox())!.y - pill.y)).toBeLessThan(1)
    // Read half way through the 4 s fade: until its first frame the copy is still fully opaque.
    const faded = await ghost.evaluate((el) => {
      el.getAnimations().forEach((a) => { a.pause(); a.currentTime = 2000 })
      return Number(getComputedStyle(el).opacity)
    })
    expect(faded).toBeLessThan(1)
  })

  // The row leaving moves New plan's Save bar, which holds the toast, in the same commit.
  for (const [width, height] of [[375, 812], [768, 1024], [1280, 800]]) {
    test(`a replaced toast fades from where it stood at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openForm(page)
      await slow(page)
      await page.getByRole('button', { name: 'Remove exercise 2' }).click()
      await page.getByRole('button', { name: /^Row/ }).click()
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
      // The first scroll position where a tap reaches Remove. Not a locator click, which may scroll
      // again after the toast's place is read.
      const tap = await page.getByRole('button', { name: 'Remove exercise 1' }).evaluate((button) => {
        for (let top = 0; top <= document.documentElement.scrollHeight; top += 8) {
          window.scrollTo(0, top)
          const box = button.getBoundingClientRect()
          const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
          if (document.elementFromPoint(x, y) === button) return { x, y }
        }
        throw new Error('Remove is never tappable')
      })
      const live = (await page.getByRole('status').boundingBox())!
      await page.mouse.click(tap.x, tap.y)
      const ghost = page.locator('body > .toast[aria-hidden="true"]')
      await expect(ghost).toHaveCount(1)
      await expect(page.getByRole('status')).toHaveText(/Exercise 1 removed/)
      expect(Math.abs((await ghost.boundingBox())!.y - live.y)).toBeLessThan(1)
    })
  }

  test('a toast that times out fades from where it is, not from where an earlier click found it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await openForm(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    await slow(page)
    const toast = page.getByRole('status')
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    const atClick = (await toast.boundingBox())!.y
    // Expanding the row keeps the toast and moves the bar.
    await page.getByRole('button', { name: /^Row/ }).click()
    await page.mouse.move(0, 0)
    const live = (await toast.boundingBox())!.y
    expect(Math.abs(live - atClick)).toBeGreaterThan(1)
    const ghost = page.locator('body > .toast[aria-hidden="true"]')
    await expect(ghost).toHaveCount(1, { timeout: 10_000 })
    expect(Math.abs((await ghost.boundingBox())!.y - live)).toBeLessThan(1)
  })

  test('Undo during the fold puts focus on the restored row, not the copy', async ({ page }) => {
    await openForm(page)
    await slow(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    await page.getByRole('status').filter({ hasText: 'Exercise 2 removed' }).getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByLabel('Exercise 2 name')).toBeFocused()
    await expect(page.getByLabel('Exercise 2 name')).toHaveValue('Curl')
  })

  test('a removed exercise folds away while the rows below move up', async ({ page }) => {
    await openForm(page)
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByLabel('Exercise 3 name').fill('Shrug')
    await page.getByRole('button', { name: /^Curl/, expanded: false }).click()
    await slow(page)
    const shrug = page.getByRole('button', { name: /^Shrug/ })
    const before = (await shrug.boundingBox())!.y
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    const ghost = page.locator('.createPlanFormList > li[aria-hidden="true"]')
    await expect(ghost).toHaveCount(1)
    await expect(ghost.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('listitem')).toHaveCount(2)
    const during = await ghost.evaluate((el) => el.getBoundingClientRect().height)
    expect(during).toBeGreaterThan(0)
    // The next row is below the shrinking copy, then settles above where it started.
    await ghost.evaluate((el) => el.getAnimations().forEach((a) => a.finish()))
    await expect(ghost).toHaveCount(0)
    expect((await shrug.boundingBox())!.y).toBeLessThan(before)
  })

  test('the folding copy looks as the row did: segments, switch and error border', async ({ page }) => {
    await openForm(page)
    await page.getByLabel('Name', { exact: true }).fill('Pull day')
    await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Cardio' }).click()
    await expect(page.getByRole('switch', { name: /Track distance/ })).toBeChecked()
    await page.getByLabel('Exercise 2 name').fill('')
    await page.getByRole('button', { name: 'Save plan' }).click()
    await expect(page.getByLabel('Exercise 2 name')).toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Exercise 2 name').blur()
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
    const before = await looks(page.locator('.createPlanFormList > li').nth(1))
    await slow(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    const ghost = page.locator('.createPlanFormList > li[aria-hidden="true"]')
    await expect(ghost).toHaveCount(1)
    expect(await looks(ghost)).toEqual(before)
  })
})

test.describe('with reduced motion', () => {
  test('no copy is left behind', async ({ page }) => {
    await openForm(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    await page.getByRole('status').filter({ hasText: 'Exercise 2 removed' }).getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('body > .toast, .createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0)
  })
})
