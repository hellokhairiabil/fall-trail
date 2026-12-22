import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { app } from './app'

test.beforeEach(async ({ page }) => {
  await app(page).open()
})

test('opens filled in, and one press shows a first outcome', async ({ page }) => {
  const { headline, lines, outcome, plate } = app(page)
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await expect(headline).toHaveText('Everything is running')

  await outcome.getByRole('button', { name: 'Take payment-api down' }).click()
  await expect(headline).toHaveText('payment-api is down')
  expect(await lines()).toEqual({
    Broken: 'Checkout at hit 3',
    Failing: 'shop-web, order-api',
    'Still fine': 'View orders, Browse items',
  })
  await expect(plate('payment-api')).toHaveAccessibleName('payment-api Backend Down')
  await expect(plate('order-api')).toHaveAccessibleName('order-api Backend Failing in 1/2 flows')
  await expect(plate('stock-api')).toHaveAccessibleName('stock-api Backend OK')
  await expect(plate('notif-worker')).toHaveAccessibleName('notif-worker Backend Idle')

  await outcome.getByRole('button', { name: 'Bring payment-api back' }).click()
  await expect(headline).toHaveText('Everything is running')
  await expect(plate('payment-api')).toHaveAccessibleName('payment-api Backend')
  expect(requests).toEqual([])
})

test('a dead reader only delays the flow, and its queue backs up', async ({ page }) => {
  const { inTheList, lines, plate } = app(page)
  await inTheList(async () => {
    await page.getByRole('switch', { name: 'notif-worker is running' }).click()
  })
  expect(await lines()).toEqual({
    Delayed: 'Checkout at hit 5',
    'Backed up': 'order-queue',
    'Still fine': 'View orders, Browse items',
  })
  await expect(plate('order-queue')).toHaveAccessibleName('order-queue Queue Backed up')
})

test('a service shows its address, and one of its endpoints can go down alone', async ({ page }) => {
  const { flow, headline, lines, plate } = app(page)
  const detail = page.getByRole('dialog', { name: 'order-api' })
  await plate('order-api').click()
  await expect(detail.getByText('https://order.shop.example', { exact: true })).toBeVisible()
  await expect(detail.getByText('https://order.shop.example/orders')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()
  await expect(plate('order-api')).toBeFocused()

  await page.keyboard.press('Enter')
  await detail.getByRole('button', { name: 'Take down GET /orders' }).click()
  await expect(detail).toBeHidden()
  await expect(headline).toHaveText('GET /orders on order-api is down')
  expect(await lines()).toEqual({
    Broken: 'View orders at hit 1',
    Failing: 'shop-web',
    'Still fine': 'Checkout, Browse items',
  })
  // The flow that broke is the one on the map.
  await expect(flow('View orders')).toBeChecked()
})

test('the map follows the list while it is being typed', async ({ page }) => {
  const { headline, inTheList, lines, plate } = app(page)
  await inTheList(async () => {
    await page.getByRole('button', { name: 'Add a service' }).click()
    await page.getByRole('textbox', { name: 'Service name' }).last().fill('search-api')
    const browse = page.getByRole('region', { name: 'Browse items' })
    await browse.getByRole('button', { name: 'Add a hit' }).click()
    await browse.getByRole('combobox', { name: 'Hit 2, from' }).selectOption('shop-web')
    await browse.getByRole('combobox', { name: 'Hit 2, to' }).selectOption('search-api')
    await browse.getByRole('textbox', { name: 'Hit 2, endpoint' }).fill('GET /search')
  })
  await plate('search-api').click()
  await page.getByRole('dialog', { name: 'search-api' }).getByRole('button', { name: 'Take search-api down' }).click()
  await expect(headline).toHaveText('search-api is down')
  expect(await lines()).toMatchObject({ Broken: 'Browse items at hit 2', 'Still fine': 'Checkout, View orders' })
})

test('a hit that makes no sense says why, and the other flows still work', async ({ page }) => {
  const { flow, inTheList, lines, outcome, replay } = app(page)
  await inTheList(async () => {
    const checkout = page.getByRole('region', { name: 'Checkout' })
    await checkout.getByRole('combobox', { name: 'Hit 1, to' }).selectOption('order-queue')
    await expect(checkout.getByText('A frontend can only hit a backend.')).toBeVisible()
  })
  await expect(flow('Checkout')).toHaveAccessibleName(/Incomplete/)
  await expect(replay.getByRole('button', { name: 'Play' })).toBeDisabled()

  await outcome.getByRole('button', { name: 'Take payment-api down' }).click()
  expect(await lines()).toEqual({ 'Still fine': 'View orders, Browse items', Incomplete: 'Checkout' })
})

test('a service that is still used cannot be removed', async ({ page }) => {
  const { inTheList, plate } = app(page)
  await inTheList(async () => {
    await page.getByRole('button', { name: 'Remove stock-api' }).click()
    await expect(page.getByText('Used in Checkout, Browse items. Remove those hits first.')).toBeVisible()
  })
  await expect(plate('stock-api')).toBeVisible()
})

/** Every sentence the replay shows, in order. */
async function captionsOf(page: Page, play: () => Promise<void>, last: string) {
  const caption = app(page).replay.locator('p[aria-live]')
  await caption.evaluate((element) => {
    const seen: string[] = []
    Object.assign(window, { seen })
    new MutationObserver(() => seen.push(element.textContent ?? '')).observe(element, {
      characterData: true,
      childList: true,
      subtree: true,
    })
  })
  await play()
  await expect(caption).toHaveText(last, { timeout: 15_000 })
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  return seen.filter((text, i) => text !== seen[i - 1])
}

test('a replay follows the hits, stops at the break, and can run again', async ({ page }) => {
  const { outcome, replay } = app(page)
  await outcome.getByRole('button', { name: 'Take payment-api down' }).click()
  const story = [
    'Hit 1. shop-web calls order-api, POST /orders.',
    'Hit 2. order-api calls stock-api, POST /reserve.',
    'Hit 3. order-api calls payment-api, POST /charge. No answer.',
    'order-api fails, so shop-web gets an error.',
    'Checkout ends in an error at hit 3.',
  ]
  const play = () => replay.getByRole('button', { name: 'Play' }).click()
  expect(await captionsOf(page, play, story.at(-1)!)).toEqual(story)
  await play()
  await expect(replay.getByText(story[0]!)).toBeVisible()
  await expect(page.locator('.pulse')).toBeVisible()
  await replay.getByRole('button', { name: 'Stop' }).click()
  await expect(page.locator('.pulse')).toBeHidden()
})

test('a replay left halfway does not carry on by itself', async ({ page }) => {
  const { flow, replay } = app(page)
  await replay.getByRole('button', { name: 'Play' }).click()
  await flow('View orders').check({ force: true })
  await flow('Checkout').check({ force: true })
  await expect(replay.getByRole('button', { name: 'Play' })).toBeVisible()
  await expect(page.locator('.pulse')).toHaveCount(0)
})

test.describe('when the system asks for less motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('a replay tells the same story without moving anything', async ({ page }) => {
    const { flow, replay } = app(page)
    await flow('View orders').check({ force: true })
    await replay.getByRole('button', { name: 'Play' }).click()
    await expect(replay.getByText('Hit 1. shop-web calls order-api, GET /orders.')).toBeVisible()
    await expect(page.locator('.pulse')).toHaveCount(0)
    await expect(replay.getByText('View orders finishes.')).toBeVisible()
  })
})

test('nothing needs zooming or scrolling sideways', async ({ page }) => {
  const { outcome } = app(page)
  await outcome.getByRole('button', { name: 'Take payment-api down' }).click()
  await expect(outcome.getByText('Checkout at hit 3')).toBeInViewport({ ratio: 1 })
  const sizes = await page.evaluate(() => {
    const board = document.querySelector('.react-flow')!.parentElement!.parentElement!
    const scale = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')!).transform).a
    return {
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      board: board.scrollWidth - board.clientWidth,
      plateText: parseFloat(getComputedStyle(document.querySelector('.plate-words')!).fontSize) * scale,
      cutOff: [...document.querySelectorAll('.plate-name, .plate-words > :last-child')].filter((e) => e.scrollWidth > e.clientWidth)
        .length,
    }
  })
  expect(sizes).toMatchObject({ page: 0, board: 0, cutOff: 0 })
  expect(sizes.plateText).toBeGreaterThanOrEqual(12)
})

test('a finger on the map scrolls the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only a phone has to scroll past the map.')
  await page.setViewportSize({ width: 390, height: 600 })
  const box = (await app(page).plate('order-api').boundingBox())!
  const session = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + 20, y: box.y + 20 - by }],
    })
  await touch('touchStart')
  for (let by = 20; by <= 200; by += 20) await touch('touchMove', by)
  await touch('touchEnd')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
})

test('the map cannot be dragged off the board', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone the page scrolls instead.')
  const { map, plate } = app(page)
  const board = (await map.boundingBox())!
  const before = (await plate('shop-web').boundingBox())!
  await page.mouse.move(board.x + 300, board.y + 40)
  await page.mouse.down()
  await page.mouse.move(board.x + 900, board.y + 400, { steps: 5 })
  await page.mouse.up()
  const after = (await plate('shop-web').boundingBox())!
  expect(Math.abs(after.x - before.x)).toBeLessThan(2)
  expect(Math.abs(after.y - before.y)).toBeLessThan(2)
})

test('has no accessibility problems a machine can find', async ({ page }) => {
  const { inTheList, outcome, plate } = app(page)
  const problems = async () => {
    // Colours are still changing during the fall.
    await page.waitForTimeout(900)
    const { violations } = await new AxeBuilder({ page }).analyze()
    return violations.flatMap((v) => v.nodes.map((node) => `${v.id}: ${node.target.join(' ')} ${node.failureSummary}`))
  }
  expect.soft(await problems()).toEqual([])
  await outcome.getByRole('button', { name: 'Take payment-api down' }).click()
  expect.soft(await problems()).toEqual([])
  await inTheList(async () => {
    await page.getByRole('switch', { name: 'notif-worker is running' }).click()
    expect.soft(await problems()).toEqual([])
  })
  await plate('order-api').click()
  expect.soft(await problems()).toEqual([])
})
