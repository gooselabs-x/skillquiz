import { test, expect } from '@playwright/test'
import { expectNoHorizontalScroll, press } from './helpers'

for (const [name, status] of [['Принять', 'accepted'], ['Закрыть', 'declined']] as const) {
	test(`Баннер cookie сохраняет выбор «${name}»`, async ({ page }, info) => {
		await page.route(/mc\.yandex\.ru|yandex\.ru\/ads/, route => route.fulfill({ status: 200, body: '' }))
		await page.goto('/', { waitUntil: 'domcontentloaded' })
		const banner = page.getByRole('dialog', { name: /Используем cookie/ })
		const button = banner.getByRole('button', { name, exact: true })
		await expect(banner).toHaveCSS('opacity', '1')
		await expect(button).toBeInViewport()
		await expect(banner.getByRole('link', { name: 'cookie' })).toHaveAttribute('href', '/privacy#cookies')
		await expect(banner.getByRole('button')).toHaveCount(2)
		const title = await banner.locator('p').boundingBox()
		const actions = await button.boundingBox()
		expect(actions!.x).toBeGreaterThanOrEqual(title!.x + title!.width)
		expect(title!.height).toBeLessThanOrEqual(41)
		await expectNoHorizontalScroll(page)
		await press(info, button)
		await expect(banner).toBeHidden()
		await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('cookieConsent') ?? 'null')?.status)).toBe(status)
		await page.reload({ waitUntil: 'domcontentloaded' })
		await expect(page.locator('.gooseui-cookie')).toBeHidden()
	})
}
