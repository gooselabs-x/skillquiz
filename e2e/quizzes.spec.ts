import { test, expect } from '@playwright/test'
import { encodeAnswers } from '../lib/quiz/codec'
import { QUIZZES } from '../content/quizzes'
import { expectNoBadText, expectNoHorizontalScroll, prepare, press, shot, SITE_URL } from './helpers'

/**
 * Каждый тест проходится целиком на iPhone 15 и iPhone SE пальцем:
 * старт → все вопросы → экран результата → PDF → ссылка для шаринга.
 */
for (const quiz of QUIZZES) {
	test(`тест ${quiz.slug} проходится целиком`, async ({ page }, info) => {
		const errors = await prepare(page)
		await page.goto(`/tests/${quiz.slug}`)
		await expect(page.getByTestId('quiz-start')).toBeVisible()
		await expect(page.locator('h1')).toHaveText(quiz.title)
		await expectNoHorizontalScroll(page)
		if (quiz.slug === 'stress-level') await page.screenshot({ path: shot(info, 'quiz-start') })

		await press(info, page.getByTestId('quiz-begin'))
		const timer = page.getByTestId('quiz-timer')
		if (quiz.slug === 'iq') {
			await expect(timer).toBeVisible()
			await expect(timer).not.toHaveText('00:00')
			await page.screenshot({ path: shot(info, 'iq-timer') })
			await page.reload()
			await expect(timer).toHaveText(/^[0-9]+:[0-9]{2}$/)
			await expect(timer).not.toHaveText('00:00')
		} else await expect(timer).toHaveCount(0)
		const total = quiz.questions.length
		const rnd = (i: number) => (i * 7 + quiz.slug.length) % quiz.questions[i].options.length

		for (let i = 0; i < total; i++) {
			await expect(page.getByTestId('quiz-counter')).toHaveText(`${i + 1} из ${total}`)
			await expect(page.getByTestId('quiz-question-text')).toHaveText(quiz.questions[i].text)
			const options = page.getByTestId('quiz-option')
			const slider = page.getByRole('slider')
			const graded = await slider.count() > 0
			const count = quiz.questions[i].options.length
			if (graded) {
				await expect(slider).toHaveAttribute('max', String(count - 1))
				await expect(page.getByTestId('scale-label')).toHaveCount(count)
				await expect(page.getByTestId('quiz-forward')).toBeDisabled()
			} else await expect(options).toHaveCount(count)
			if (i === 2) {
				await expectNoHorizontalScroll(page)
				if (['stress-level', 'attachment-style', 'financial-literacy'].includes(quiz.slug)) {
					await page.waitForTimeout(400)
					await page.screenshot({ path: shot(info, `question-${quiz.slug}`) })
				}
			}
			// На третьем вопросе проверяем «Назад»: вернуться и ответить снова
			if (i === 3) {
				await press(info, page.getByTestId('quiz-back'))
				await expect(page.getByTestId('quiz-counter')).toHaveText(`3 из ${total}`)
				await press(info, page.getByTestId('quiz-forward'))
				await expect(page.getByTestId('quiz-counter')).toHaveText(`4 из ${total}`)
			}
			// На пятом проверяем сохранение прогресса: перезагрузка → тот же вопрос
			if (i === 5) {
				await page.reload()
				await expect(page.getByTestId('quiz-counter')).toHaveText(`6 из ${total}`)
			}
			if (graded) {
				const box = await slider.boundingBox()
				const fraction = rnd(i) / (count - 1)
				await slider.tap({ position: { x: box!.height / 2 + fraction * (box!.width - box!.height), y: box!.height / 2 } })
				await expect(slider).toHaveValue(String(rnd(i)))
				await expect(page.getByTestId('quiz-forward')).toBeEnabled()
				await press(info, page.getByTestId('quiz-forward'))
			} else await press(info, options.nth(rnd(i)))
		}

		await page.waitForURL(new RegExp(`/tests/${quiz.slug}/result/a[0-9a-z]+$`), { timeout: 30_000 })
		expect(page.url().split('/').at(-1)).toBe(encodeAnswers(quiz.questions.map((_, i) => rnd(i))))
		const hero = page.getByTestId('result-hero')
		await expect(hero).toBeVisible()
		const duration = page.getByTestId('result-duration')
		if (quiz.slug === 'iq') {
			await expect(duration).toHaveText(/^\d+:\d{2}$/)
			await expect(duration).not.toHaveText('00:00')
		} else await expect(duration).toHaveCount(0)
		await expect(page.getByTestId('result-saved')).toBeVisible()
		await expect(page.getByTestId('result-blocks').locator('[data-block]')).not.toHaveCount(0)
		if (quiz.kind !== 'knowledge') await expect(page.getByTestId('result-disclaimer')).toBeVisible()
		const comparison = page.getByTestId('result-comparison')
		if (quiz.slug === 'temperament') {
			// Эта последовательность выбирает каждый из четырёх вариантов по пять раз.
			const choices = quiz.questions.map((_, i) => rnd(i))
			expect([0, 1, 2, 3].map(n => choices.filter(choice => choice === n).length)).toEqual([5, 5, 5, 5])
			await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Смешанный темперамент')
			await expect(page.locator('[data-block=scaleChart]')).toBeVisible()
			await expect(comparison).toHaveCount(0)
		} else if (!quiz.template?.omit?.includes('comparison')) {
			await expect(comparison).not.toContainText('Загружаем')
		}
		await expectNoBadText(page)
		await expectNoHorizontalScroll(page)
		if (['stress-level', 'personality-type', 'attachment-style', 'financial-literacy', 'financial-cushion'].includes(quiz.slug)) {
			await page.screenshot({ path: shot(info, `result-${quiz.slug}`) })
		}

		// Без входа доступен весь разбор. Файл проверяют тесты PDF и серверного сеанса.
		await page.route('**/api/account', route => route.fulfill({ json: { login: true, signedIn: false } }))
		await press(info, page.getByTestId('download-pdf'))
		const login = page.getByRole('dialog', { name: 'Войдите, чтобы скачать PDF' })
		await expect(login).toBeVisible()
		await press(info, login.getByRole('button', { name: 'Закрыть' }))
		await expect(login).toBeHidden()

		// Шаринг: ссылки на соцсети ведут на адрес результата, копирование работает
		const url = page.url()
		await press(info, page.getByTestId('share-open'))
		await expect(page.getByTestId('share-copy')).toBeVisible()
		const shareUrl = encodeURIComponent(`${SITE_URL}${new URL(url).pathname}`)
		expect(await page.getByTestId('share-telegram').getAttribute('href')).toContain(shareUrl)
		await expect(page.getByTestId('share-vk')).toHaveAttribute('href', /vk\.com\/share\.php/)
		await expect(page.getByTestId('share-whatsapp')).toHaveAttribute('href', /wa\.me/)
		await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
		await press(info, page.getByTestId('share-copy'))
		await expect(page.getByText('Ссылка на результат скопирована')).toBeVisible()

		// Ссылка открывается заново (как у получателя) и показывает тот же итог
		const heroText = (await hero.textContent()) ?? ''
		const fresh = await page.context().newPage()
		await prepare(fresh)
		await fresh.goto(url)
		await expect(fresh.getByTestId('result-hero')).toHaveText(heroText)
		if (quiz.slug === 'iq') await expect(fresh.getByTestId('result-duration')).toHaveText(await duration.innerText())
		await fresh.close()

		const goals = await page.evaluate(() => (window as unknown as { __goals?: Array<{ goal: string }> }).__goals?.map(g => g.goal) ?? [])
		expect(goals).toEqual(expect.arrayContaining(['test_complete', 'share']))
		expect(goals).not.toContain('pdf_download')

		expect(errors, errors.join('\n')).toEqual([])
	})
}

test('тест temperament проходится с ведущим типом и сравнением', async ({ page }) => {
	const errors = await prepare(page)
	const answers = [...Array(11).fill(0), ...Array(9).fill(1)]
	await page.goto(`/tests/temperament/result/${encodeAnswers(answers)}`)
	await expect(page.getByTestId('result-hero').getByRole('heading', { level: 1 })).toHaveText('Сангвиник')
	const comparison = page.getByTestId('result-comparison')
	await expect(comparison).toBeVisible()
	await expect(comparison).not.toContainText('Загружаем')
	expect(errors).toEqual([])
})
