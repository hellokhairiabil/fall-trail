import { expect, type Page } from '@playwright/test'

/** What a visitor can see and press, by the names they would use for it. */
export function app(page: Page) {
  const outcome = page.getByRole('region', { name: 'Outcome' })
  const map = page.getByRole('region', { name: 'Map' })
  const replay = page.getByRole('region', { name: 'Replay a flow' })
  return {
    outcome,
    headline: outcome.getByRole('heading', { level: 1 }),
    map,
    replay,
    plate: (name: string) => map.getByRole('button', { name: new RegExp(`^${name} `) }),
    flow: (name: string) => replay.getByRole('radio', { name: new RegExp(`^${name}`) }),

    async open() {
      await page.goto('/')
      await expect(map.getByRole('button').first()).toBeVisible()
    },
    /** Lines of the outcome as { label: text }. */
    async lines() {
      const labels = await outcome.getByRole('term').allTextContents()
      const texts = await outcome.getByRole('definition').allTextContents()
      return Object.fromEntries(labels.map((label, i) => [label, texts[i]]))
    },
    /** The list is always there on a wide screen, and behind a button on a phone. */
    async inTheList(work: () => Promise<void>) {
      const edit = page.getByRole('button', { name: 'Edit the list' })
      const phone = await edit.isVisible()
      if (phone) await edit.click()
      await work()
      if (phone) await page.getByRole('button', { name: 'Done' }).click()
    },
  }
}
