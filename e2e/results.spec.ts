import { test, expect } from '@playwright/test'
import { expectNoHorizontalScroll, prepare, press } from './helpers'
import jealousy from '../content/quizzes/jealousy'
import iq from '../content/quizzes/iq'
import { exampleAnswers } from '../lib/quiz/example'
import { encodeAnswers } from '../lib/quiz/codec'

const resultPath = (quiz: typeof jealousy | typeof iq) =>
	`/tests/${quiz.slug}/result/${encodeAnswers(exampleAnswers(quiz))}`

test('быстрые переходы и отправка результата IQ', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.route('**/api/stats?*', r =>
		r.fulfill({
			json: {
				offline: true,
				reliable: false,
				count: 0,
				percentiles: {},
				typeShare: null
			}
		})
	)
	await page.goto(resultPath(iq))
	await expect(page.getByTestId('result-comparison')).toContainText(
		'недоступна'
	)
	await expect(page.getByTestId('download-pdf')).toBeInViewport()
	await expect(page.getByTestId('share-open')).toBeInViewport()
	await expect(page.getByTestId('share-copy')).toBeHidden()
	await press(info, page.getByTestId('share-open'))
	await expect(page.locator('#share-options')).toContainText(
		'восстановить ответы'
	)
	await press(info, page.getByTestId('share-open'))
	await press(
		info,
		page.getByRole('link', { name: 'Разбор ответов', exact: true })
	)
	const reviews = page.locator('[data-block=answerReview]')
	await expect(reviews).toHaveCount(Object.keys(iq.topics).length)
	await expect(reviews.first().locator('h2')).toBeInViewport()
	await expect(reviews.locator('li')).toHaveCount(iq.questions.length)
	await press(info, page.getByRole('link', { name: 'Вращение фигур', exact: true }))
	await expect(reviews.last().locator('h2')).toBeInViewport()
	await press(info, page.getByRole('link', { name: 'К итогу', exact: false }))
	await expect(page.getByTestId('result-hero')).toBeInViewport()
	await expect(page.getByTestId('result-try')).toHaveAttribute(
		'href',
		'/tests/iq'
	)
	await press(info, page.getByTestId('result-try'))
	await expect(page.getByTestId('quiz-begin')).toBeVisible()
	const event = await page.evaluate(() =>
		(window as unknown as { __goals: unknown[] }).__goals.at(-1)
	)
	expect(event).toEqual({ goal: 'result_try', params: { quiz: 'iq' } })
	expect(errors).toEqual([])
})

test('на странице сравнения видны только реальные данные, в целях только слаги', async ({
	page
}, info) => {
	const errors = await prepare(page)
	await page.route('**/api/stats?*', r =>
		r.fulfill({
			json: {
				count: 80,
				reliable: true,
				percentiles: { main: 65 },
				typeShare: null
			}
		})
	)
	await page.goto(resultPath(jealousy))
	await expect(page.getByTestId('comparison-percent')).toHaveText(
		'65-й процентиль'
	)
	await expect(page.locator('meta[name=robots]')).toHaveAttribute(
		'content',
		/noindex/
	)
	await page.evaluate(() =>
		document.addEventListener('click', e => e.preventDefault(), {
			capture: true
		})
	)
	for (const [selector, goal] of [
		['#res-articles', 'result_article'],
		['#res-related', 'result_next_test']
	]) {
		const link = page
			.locator(`section[aria-labelledby="${selector.slice(1)}"] a`)
			.first()
		const destination = (await link.getAttribute('href'))!.split('/').pop()
		await press(info, link)
		const event = await page.evaluate(() =>
			(window as unknown as { __goals: unknown[] }).__goals.at(-1)
		)
		expect(event).toEqual({
			goal,
			params: { quiz: jealousy.slug, destination }
		})
	}
	expect(errors).toEqual([])
})

test('ревность — открытие шкалы, клавиатура и печать', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.goto(resultPath(jealousy))
	const hero = page.getByTestId('result-hero')
	await expect(hero).toContainText('48%')
	await expect(hero.locator('pattern')).toHaveCount(0)
	await expect(page.getByTestId('download-pdf')).toBeInViewport()
	await press(info, page.getByRole('link', { name: 'По шкалам' }))
	const chart = page.locator('[data-block=scaleChart]')
	await expect(chart.locator('h2')).toBeInViewport()
	await expect(chart.getByRole('radio', { name: /Сравнение с другими/ })).toBeChecked()
	await press(info, chart.getByText('Проверки', { exact: true }).filter({ visible: true }))
	const checking = chart.getByRole('radio', { name: /Проверки/ })
	await expect(checking).toBeChecked()
	await expect(chart.getByRole('heading', { level: 3 })).toHaveText('Проверки')
	await checking.focus()
	await page.keyboard.press('ArrowDown')
	await expect(chart.getByRole('heading', { level: 3 })).toHaveText('Сравнение с другими')
	await expectNoHorizontalScroll(page)
	await page.emulateMedia({ media: 'print' })
	await expect(chart.locator('h3:visible')).toHaveCount(6)
	expect(errors).toEqual([])
})

test('среднее время IQ по общей ссылке без личного замера', async ({ page }) => {
	await prepare(page)
	await page.route('**/api/stats?*', r => r.fulfill({
		json: { reliable: true, count: 50, percentiles: {}, typeShare: null, time: { count: 42, meanSec: 748 } }
	}))
	await page.goto(resultPath(iq))
	await expect(page.getByTestId('result-mean')).toHaveText('12:28')
	await expect(page.getByTestId('result-duration')).toHaveCount(0)
	await expect(page.locator('[data-block=timing] a')).toHaveCount(2)
	await expectNoHorizontalScroll(page)
})
