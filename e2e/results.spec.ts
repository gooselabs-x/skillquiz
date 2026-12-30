import { test, expect } from '@playwright/test'
import { expectNoHorizontalScroll, prepare, press, SITE_URL } from './helpers'
import sins from '../content/quizzes/seven-deadly-sins'
import jealousy from '../content/quizzes/jealousy'
import personality from '../content/quizzes/personality-type'
import iq from '../content/quizzes/iq'
import { exampleAnswers } from '../lib/quiz/example'
import { encodeAnswers } from '../lib/quiz/codec'

const resultPath = (quiz: typeof jealousy | typeof iq | typeof personality | typeof sins) =>
	`/tests/${quiz.slug}/result/${encodeAnswers(exampleAnswers(quiz))}`

test('диаграмма и семь шкал помещаются под шапкой над кнопкой «Наверх»', async ({ page }) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.goto(resultPath(sins))
	const toc = page.getByRole('navigation', { name: 'Оглавление результата' })
	await expect(toc.getByRole('link', { name: 'Кратко' })).toHaveAttribute('href', '#result-hero-0')
	await toc.getByRole('link', { name: 'Составляющие' }).click()
	const chart = page.locator('[data-block=scaleChart]')
	await expect(chart.locator('h2')).toBeInViewport()
	await expect(chart.getByRole('img', { name: 'Диаграмма шкал' })).toBeVisible()
	await expect(chart.getByRole('listitem')).toHaveCount(7)
	await page.evaluate(() => document.fonts.ready)
	for (const viewport of [{ width: 393, height: 695 }, { width: 375, height: 548 }, { width: 320, height: 568 }]) {
		await page.setViewportSize(viewport)
		await chart.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
		await expect(page.locator('[data-scroll-top]')).toHaveCSS('opacity', '1')
		const box = (await chart.boundingBox())!
		const header = (await page.locator('[data-site-header]').boundingBox())!
		const up = (await page.locator('[data-scroll-top]').boundingBox())!
		expect(box.y).toBeGreaterThanOrEqual(header.y + header.height)
		expect(box.y + box.height).toBeLessThan(up.y)
		if (viewport.height < 600) {
			const row = chart.getByRole('listitem').first()
			const bar = row.locator(':scope > div').last()
			expect((await bar.boundingBox())!.width).toBeGreaterThan((await row.boundingBox())!.width / 2)
		}
		await expectNoHorizontalScroll(page)
	}
	expect(errors).toEqual([])
})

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
				comparisons: { main: { direction: 'higher', value: 65 } },
				typeShare: null
			}
		})
	)
	await page.goto(resultPath(jealousy))
	await expect(page.getByTestId('comparison-percent')).toHaveText('65%')
	const comparison = page.getByTestId('result-comparison')
	await expect(comparison).toContainText('Ваш результат выше, чем примерно у 65% участников теста')
	await expect(comparison.locator('svg:visible circle.fill-primary')).toHaveCount(65)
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

test('приглашение пройти тест не раскрывает личный результат', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.route('**/api/stats?*', r => r.fulfill({
		json: { reliable: false, count: 18, percentiles: {}, typeShare: null }
	}))
	await page.goto(resultPath(jealousy))
	const button = page.getByRole('button', { name: 'Поделиться тестом', exact: true })
	await button.scrollIntoViewIfNeeded()
	const box = page.getByTestId('result-comparison')
	const before = await box.boundingBox()
	await press(info, button)
	const dialog = page.getByRole('dialog', { name: 'Поделиться тестом' })
	await expect(dialog).toBeInViewport({ ratio: 0.99 })
	expect((await box.boundingBox())?.height).toBe(before?.height)
	const url = SITE_URL + '/tests/' + jealousy.slug
	for (const network of ['telegram', 'vk', 'whatsapp']) {
		const link = new URL((await page.getByTestId('share-quiz-' + network).getAttribute('href'))!)
		if (network === 'whatsapp') expect(link.searchParams.get('text')).toBe(jealousy.title + ' ' + url)
		else expect(link.searchParams.get('url')).toBe(url)
	}
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
	await press(info, page.getByTestId('share-quiz-copy'))
	await expect(page.getByTestId('share-quiz-copy')).toHaveText('Ссылка скопирована')
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url)
	await page.keyboard.press('Escape')
	await expect(button).toBeFocused()
	await press(info, page.getByTestId('share-open'))
	await expect(page.getByTestId('share-telegram')).toHaveAttribute('href', new RegExp(encodeURIComponent(resultPath(jealousy))))
	await expectNoHorizontalScroll(page)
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

test('профиль личности показывает выбранную шкалу на экране и все пять при печати', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.goto(resultPath(personality))
	await press(info, page.getByRole('link', { name: 'По шкалам' }))
	const chart = page.locator('[data-block=scaleChart]')
	await expect(chart.getByRole('radio')).toHaveCount(5)
	for (const name of ['Доброжелательность', 'Открытость опыту']) {
		await press(info, chart.locator('label').getByText(name, { exact: true }))
		await expect(chart.getByRole('heading', { level: 3 })).toHaveText(name)
	}
	await expectNoHorizontalScroll(page)
	await page.emulateMedia({ media: 'print' })
	await expect(chart.locator('h3:visible')).toHaveCount(5)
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
