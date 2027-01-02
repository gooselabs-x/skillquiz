import { expect, test } from '@playwright/test'
import { resultAuditCases } from '../test/fixtures/result-audit'
import { encodeAnswers } from '../lib/quiz/codec'
import { buildResult } from '../lib/quiz/engine'
import { formatDescription } from '../lib/utils'
import { expectNoHorizontalScroll, prepare } from './helpers'

test.use({ isMobile: false, hasTouch: false })

test('пять результатов: крайние ответы и пороги на узком и широком экране', async ({ page }) => {
	test.setTimeout(180_000)
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.route('**/api/stats?*', r => r.fulfill({
		json: { reliable: false, count: 0, percentiles: {}, typeShare: null }
	}))
	for (const viewport of [{ width: 393, height: 852 }, { width: 1366, height: 900 }]) {
		await page.setViewportSize(viewport)
		for (const item of resultAuditCases) {
			await test.step(`${viewport.width} · ${item.name}`, async () => {
				const response = await page.goto(`/tests/${item.quiz.slug}/result/${encodeAnswers(item.answers)}`, { waitUntil: 'load' })
				expect(response?.status()).toBe(200)
				const hero = page.getByTestId('result-hero')
				await expect(hero.getByRole('heading', { level: 1 })).toHaveText(item.title)
				const value = item.value
				if (value) await expect(hero.getByTestId('result-value')).toHaveText(value)
				const result = buildResult(item.quiz, item.answers)
				const headline = result.blocks[0]
				if (headline.type === 'hero') {
					const summary = formatDescription(headline.data.summary)
					await expect(hero.getByText(summary, { exact: true })).toBeVisible()
				}
				if (item.quiz.slug === 'personality-type') {
					const chart = page.locator('[data-block=scaleChart]')
					await expect(chart.getByRole('radio')).toHaveCount(5)
					if (viewport.width === 393) {
						const last = chart.getByRole('radio', { name: /Открытость опыту/ })
						await last.focus()
						await expect(last).toBeFocused()
						await page.keyboard.press('Space')
						await expect(last).toBeChecked()
						await expect(chart.locator('[data-active=true] h3')).toHaveText('Открытость опыту')
					}
				}
				if (item.quiz.slug === 'iq') {
					await expect(page.locator('[data-block=answerReview] li')).toHaveCount(30)
				}
				if (item.quiz.slug === 'financial-cushion') {
					await expect(page.locator('[data-block=breakdown] dt')).toHaveCount(4)
				}
				await expect(page.getByTestId('download-pdf')).toBeVisible()
				await expectNoHorizontalScroll(page)
			})
		}
	}
	expect(errors).toEqual([])
})
