import { expect, test, type Page } from '@playwright/test'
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

    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(toast).toHaveCount(0)
    const ghost = page.locator('body > .toast[aria-hidden="true"]')
    await expect(ghost).toHaveCount(1)
    await expect(ghost.getByRole('button')).toHaveCount(0)
    expect(await ghost.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(1)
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
})

test.describe('with reduced motion', () => {
  test('no copy is left behind', async ({ page }) => {
    await openForm(page)
    await page.getByRole('button', { name: 'Remove exercise 2' }).click()
    await page.getByRole('status').filter({ hasText: 'Exercise 2 removed' }).getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('body > .toast, .createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0)
  })
})
