import { test, expect, type Page } from '@playwright/test'
import { expectNoBadText, expectNoHorizontalScroll, prepare, press, shot } from './helpers'

const code = (answer: number, questions = 25) => 'a' + String(answer).repeat(questions)
const DAY = 24 * 60 * 60_000

/** Кладёт в браузер историю, как будто тесты уже пройдены */
async function withHistory(page: Page, entries: unknown[], extra: Record<string, string> = {}) {
	await page.addInitScript(
		([history, rest]) => {
			// Скрипт выполняется при каждой загрузке: второй раз историю не возвращаем
			if (sessionStorage.getItem('seeded')) return
			sessionStorage.setItem('seeded', '1')
			if (history.length) localStorage.setItem('sq:history', JSON.stringify(history))
			for (const [key, value] of Object.entries(rest)) localStorage.setItem(key, value)
		},
		[entries, extra] as const
	)
}

/** Вход есть не на каждом сервере, поэтому его ответы подставляем */
async function mockAccount(page: Page, state: { login: boolean; signedIn: boolean }) {
	await page.route('**/api/account', route => route.fulfill({ json: state }))
}

async function signedHistory(page: Page) {
	await mockAccount(page, { login: true, signedIn: true })
	const rows = new Map<number, unknown>()
	await page.route('**/api/account/results', route => {
		const body = route.request().postDataJSON()
		if (route.request().method() === 'DELETE') rows.delete(body.at)
		for (const item of body.items ?? []) {
			if (item.quiz === 'stress-level') rows.set(item.at, { ...item, summary: { title: 'Итог', value: '1 из 2', percent: 50 } })
		}
		return route.fulfill({ json: { rows: Array.from(rows.values()) } })
	})
}

test('кабинет: пустой после входа', async ({ page }, info) => {
	const errors = await prepare(page)
	await signedHistory(page)
	await page.goto('/account')
	await expect(page.locator('h1')).toHaveText('Личный кабинет')
	await expect(page.getByRole('heading', { name: 'Здесь появятся ваши результаты' })).toBeVisible()
	await expect(page.getByRole('heading', { name: 'С чего начать' })).toBeVisible()
	// В записи Вебвизора вместо текста кабинета случайные буквы: так обещает политика
	await expect(page.locator('.ym-hide-content').filter({ hasText: 'Здесь появятся ваши результаты' })).toHaveCount(1)
	// Повторный вход не нужен
	await expect(page.getByLabel('Почта')).toHaveCount(0)
	await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/)
	await expectNoHorizontalScroll(page)
	await page.screenshot({ path: shot(info, 'account-empty'), fullPage: true })
	expect(errors, errors.join('\n')).toEqual([])
})

test('кабинет: история после входа, удаление и возврат', async ({ page }, info) => {
	const errors = await prepare(page)
	await signedHistory(page)
	const now = Date.now()
	await withHistory(
		page,
		[
			{ quiz: 'stress-level', code: code(1), at: now },
			{ quiz: 'stress-level', code: code(3), at: now - 30 * DAY },
			{ quiz: 'net-takogo-testa', code: 'a111', at: now }
		],
		{ 'sq:progress:attachment-style': JSON.stringify({ v: 1, answers: [0, 1, ...Array(13).fill(null)], index: 2, startedAt: now }) }
	)
	await page.goto('/account')
	await expect(page.getByText('Отвечено 2 из 15')).toBeVisible()
	await expect(page.getByRole('link', { name: 'Продолжить' })).toHaveAttribute('href', '/tests/attachment-style')
	const card = page.getByTestId('history-card')
	await expect(card).toHaveCount(1)
	await expect(card).toContainText('Тест на уровень стресса')
	await expect(card).toContainText(/\d+ из \d+/)
	// Вебвизор скрывает здесь текст, но не атрибуты: названий и дат в них быть не должно
	const attributes = await card.evaluate(node => [...node.querySelectorAll('*')].flatMap(el => [...el.attributes].map(a => a.value)))
	expect(attributes.filter(value => /[а-яё]/i.test(value))).toEqual([])
	await expect(card).toContainText('Прошлый раз')
	await expect(page.getByRole('heading', { name: /Пройдено 1 из \d+/ })).toBeVisible()
	await expect(page.getByRole('link', { name: 'Личный кабинет, пройдено: 1 тест' })).toBeVisible()
	await expectNoBadText(page)
	await expectNoHorizontalScroll(page)

	await press(info, card.getByText('Все попытки: 2'))
	const remove = card.getByRole('button', { name: /Удалить результат/ })
	await expect(remove).toHaveCount(2)
	await page.screenshot({ path: shot(info, 'account-history'), fullPage: true })
	await press(info, remove.last())
	await expect(card.getByText('Все попытки')).toHaveCount(0)
	await press(info, page.getByRole('button', { name: 'Вернуть' }))
	await expect(card.getByText('Все попытки: 2')).toBeVisible()

	await page.reload()
	await expect(card.getByText('Все попытки: 2')).toBeVisible()
	await press(info, card.getByRole('link', { name: 'Открыть разбор' }))
	await expect(page.getByTestId('result-hero')).toBeVisible()
	await expect(page.getByTestId('result-saved')).toBeVisible()
	expect(errors, errors.join('\n')).toEqual([])
})

test('кабинет: результат до появления истории не теряется', async ({ page }) => {
	await prepare(page)
	await signedHistory(page)
	await withHistory(page, [], { 'sq:last:stress-level': code(2) })
	await page.goto('/account')
	await expect(page.getByTestId('history-card')).toContainText('Дата не записана')
	await page.goto('/tests/stress-level')
	await expect(page.getByRole('link', { name: 'Мой прошлый результат' })).toHaveAttribute('href', `/tests/stress-level/result/${code(2)}`)
})

test('чужая ссылка на результат не попадает в историю', async ({ page }) => {
	await prepare(page)
	await page.goto(`/tests/stress-level/result/${code(2)}`)
	await expect(page.getByTestId('result-hero')).toBeVisible()
	await expect(page.getByTestId('result-saved')).toHaveCount(0)
	await expect(page.getByRole('link', { name: 'Личный кабинет', exact: true }).first()).toBeVisible()
})

test('кабинет: вход по коду из письма и выход', async ({ page }, info) => {
	const errors = await prepare(page)
	await mockAccount(page, { login: true, signedIn: false })
	const local = { quiz: 'stress-level', code: code(1), at: Date.now() }
	const phone = { quiz: 'stress-level', code: code(3), at: Date.now() - 30 * DAY }
	await withHistory(page, [local])
	const sent: unknown[] = []
	await page.route('**/api/account/code', route => {
		sent.push(route.request().postDataJSON())
		return route.fulfill({ json: { ok: true } })
	})
	await page.route('**/api/account/login', route => {
		const body = route.request().postDataJSON()
		if (body.code !== '123456') return route.fulfill({ status: 400, json: { error: 'Код не подошёл' } })
		sent.push(body.items)
		return route.fulfill({
			json: { rows: [local, phone].map(e => ({ ...e, summary: { title: 'Итог', value: '1 из 2', percent: 50 } })) }
		})
	})
	await page.route('**/api/account/logout', route => route.fulfill({ json: { saved: true } }))
	await page.goto('/account')

	const panel = page.locator('[data-slot=auth-panel]')
	await expect(panel.locator('h1')).toHaveText('Вход и регистрация')
	await expect(page.locator('h1')).toHaveCount(1)
	await expect(panel.locator('[data-slot=auth-visual]')).toBeVisible({ visible: info.project.name === 'desktop' })
	await expectNoHorizontalScroll(page)
	const email = page.getByLabel('Почта')
	const agree = page.locator('#account-agree')
	await expect(page.locator('form:has(#account-email)')).toHaveAttribute('novalidate', '')
	await email.fill('anna@mail')
	await email.press('Enter')
	await expect(page.getByText('Проверьте адрес почты')).toBeVisible()
	await expect(email).toBeFocused()
	await email.fill('anna@mail.ru')
	await expect(page.getByText('Проверьте адрес почты')).toBeHidden()
	await press(info, page.getByRole('button', { name: 'Получить код' }))
	// Без согласия письмо не уходит
	await expect(page.getByText('Отметьте согласие')).toBeVisible()
	await expect(agree).toBeFocused()
	await expect(agree).toHaveAccessibleDescription('Отметьте согласие')
	expect(sent).toEqual([])
	await agree.press('Space')
	await expect(page.getByText('Отметьте согласие')).toBeHidden()
	await page.screenshot({ path: shot(info, 'account-login'), fullPage: true })
	await press(info, page.getByRole('button', { name: 'Получить код' }))
	await expect(page.getByText('a•••@mail.ru')).toBeVisible()
	expect(sent).toEqual([{ email: 'anna@mail.ru', agree: true }])
	await expect(page.getByText(/Новый код через \d+ с/)).toBeVisible()

	const otp = page.getByLabel('Код из письма')
	await expect(page.locator('form:has(#account-code)')).toHaveAttribute('novalidate', '')
	const slots = panel.locator('[data-slot=input-otp-slot]')
	await expect(slots).toHaveCount(6)
	await expect(otp).toBeFocused()
	await expect(slots.first()).toHaveAttribute('data-active', 'true')
	await expectNoHorizontalScroll(page)
	await otp.fill('123')
	await expect(slots.nth(3)).toHaveAttribute('data-active', 'true')
	await page.screenshot({ path: shot(info, 'account-otp'), fullPage: true })
	await otp.press('Enter')
	await expect(page.getByText('Нужны шесть цифр')).toBeVisible()
	await expect(otp).toBeFocused()
	await otp.fill('')
	await otp.pressSequentially('000000')
	await expect(page.getByText('Код не подошёл')).toBeVisible()
	await expect(otp).toBeFocused()
	await expect(otp).toHaveValue('000000')
	await otp.evaluate(input => {
		const clipboardData = new DataTransfer()
		clipboardData.setData('text/plain', '123 456')
		input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
	})
	await expect(page.getByRole('heading', { name: 'Вы вошли' })).toBeVisible()
	expect(sent[1]).toEqual([local])
	await expect(page.getByText('Все попытки: 2')).toBeVisible()
	await expectNoHorizontalScroll(page)
	await page.screenshot({ path: shot(info, 'account-signed-in'), fullPage: true })

	await press(info, page.getByRole('button', { name: 'Выйти' }))
	await expect(page.getByText('История убрана из этого браузера')).toBeVisible()
	await expect(page.getByLabel('Почта')).toBeVisible()
	await expect(page.getByTestId('history-card')).toHaveCount(0)
	expect(await page.evaluate(() => localStorage.getItem('sq:account'))).toBeNull()
	expect(errors.filter(e => !e.includes('400'))).toEqual([])
})

test('кабинет: вышли, пока грузилась история', async ({ page }, info) => {
	await prepare(page)
	await mockAccount(page, { login: true, signedIn: true })
	const entry = { quiz: 'stress-level', code: code(1), at: Date.now() }
	await withHistory(page, [{ ...entry, synced: true }], { 'sq:account': 'a•••@mail.ru' })
	let answer = () => {}
	const signedOut = new Promise<void>(resolve => (answer = resolve))
	await page.route('**/api/account/results', async route => {
		await signedOut
		await route.fulfill({ json: { rows: [{ ...entry, summary: { title: 'Итог', value: '1 из 2', percent: 50 } }] } })
	})
	await page.route('**/api/account/logout', route => route.fulfill({ json: { saved: true } }))
	await page.goto('/account')
	await press(info, page.getByRole('button', { name: 'Выйти' }))
	const empty = page.getByLabel('Почта')
	await expect(empty).toBeVisible()

	const late = page.waitForResponse('**/api/account/results')
	answer()
	await (await late).finished()
	await page.waitForTimeout(300)
	// Опоздавший ответ не должен вернуть историю на устройство
	await expect(empty).toBeVisible()
	expect(await page.evaluate(() => [localStorage.getItem('sq:history'), localStorage.getItem('sq:account')])).toEqual(['[]', null])
})

test('кабинет: при выходе последний результат не записался', async ({ page }, info) => {
	await prepare(page)
	await mockAccount(page, { login: true, signedIn: true })
	const entry = { quiz: 'stress-level', code: code(1), at: Date.now() }
	await withHistory(page, [entry], { 'sq:account': 'a•••@mail.ru' })
	await page.route('**/api/account/results', route => route.fulfill({ status: 503, json: { error: 'Кабинет сейчас недоступен' } }))
	await page.route('**/api/account/logout', route => route.fulfill({ json: { saved: false } }))
	await page.goto('/account')
	await press(info, page.getByRole('button', { name: 'Выйти' }))
	await expect(page.getByText('последние результаты не попали в кабинет')).toBeVisible()
	await expect(page.getByText('История убрана из этого браузера')).toHaveCount(0)
	await expect(page.getByTestId('history-card')).toHaveCount(0)
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sq:history')!))).toEqual([entry])
})

test('кабинет: пока результат удаляется, второй раз не нажать', async ({ page }) => {
	await prepare(page)
	await mockAccount(page, { login: true, signedIn: true })
	const entry = { quiz: 'stress-level', code: code(1), at: Date.now() }
	await withHistory(page, [{ ...entry, synced: true }], { 'sq:account': 'a•••@mail.ru' })
	let removals = 0
	let answer = () => {}
	const allowed = new Promise<void>(resolve => (answer = resolve))
	await page.route('**/api/account/results', async route => {
		if (route.request().method() === 'POST') {
			return route.fulfill({ json: { rows: [{ ...entry, summary: { title: 'Итог', value: '1 из 2', percent: 50 } }] } })
		}
		removals++
		await allowed
		await route.fulfill({ json: { ok: true } })
	})
	await page.goto('/account')
	await expect(page.getByText('1 из 2')).toBeVisible()
	const remove = page.getByRole('button', { name: /Удалить результат: Тест на уровень стресса/ })
	await remove.press('Enter')
	await expect(remove).toBeDisabled()
	// С клавиатуры можно повторить, если удалить не вышло
	await expect(remove).toBeFocused()
	await remove.press('Enter')
	answer()
	await expect(page.getByText('Результат удалён')).toBeVisible()
	await expect(page.getByTestId('history-card')).toHaveCount(0)
	expect(removals).toBe(1)
})

for (const login of [true, false]) {
	test(`кабинет: гость не видит локальные данные, вход ${login ? 'включён' : 'выключен'}`, async ({ page }) => {
		await prepare(page)
		await mockAccount(page, { login, signedIn: false })
		const entry = { quiz: 'stress-level', code: code(1), at: Date.now() }
		await withHistory(page, [entry], { 'sq:account': 'a•••@mail.ru' })
		const requests: string[] = []
		page.on('request', r => {
			if (/\/api\/(history|account\/results)$/.test(r.url())) requests.push(r.url())
		})
		await page.goto('/account')
		await expect(page.getByRole('heading', { name: login ? 'Вход и регистрация' : 'Вход временно недоступен' })).toBeVisible()
		await expect(page.getByTestId('history-card')).toHaveCount(0)
		await expect(page.getByText('Пройденные тесты')).toHaveCount(0)
		expect(requests).toEqual([])
	})
}

test('PDF: после подтверждения почты загрузка начинается сама', async ({ page }, info) => {
	await prepare(page)
	const state = { login: true, signedIn: false }
	await mockAccount(page, state)
	const result = { quiz: 'stress-level', code: code(1) }
	const entry = { ...result, at: Date.now() }
	await withHistory(page, [entry])
	await page.route('**/api/account/code', route => route.fulfill({ json: { ok: true } }))
	await page.route('**/api/account/login', route => {
		expect(route.request().postDataJSON().items).toEqual([entry])
		state.signedIn = true
		return route.fulfill({ json: { rows: [{ ...entry, summary: null }] } })
	})
	let requests = 0
	await page.route('**/api/account/pdf', route => {
		expect(state.signedIn).toBe(true)
		expect(route.request().postDataJSON()).toEqual(result)
		requests++
		return route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4' })
	})
	const path = `/tests/${result.quiz}/result/${result.code}`
	await page.goto(path)
	await press(info, page.getByTestId('download-pdf'))
	const dialog = page.getByRole('dialog', { name: 'Войдите, чтобы скачать PDF' })
	await expect(dialog).toBeVisible()
	expect(requests).toBe(0)
	await expectNoHorizontalScroll(page)
	await dialog.getByLabel('Почта').fill('reader@example.com')
	await press(info, dialog.locator('label[for="account-agree"]').first())
	await press(info, dialog.getByRole('button', { name: 'Получить код' }))
	const download = page.waitForEvent('download')
	await expect(dialog.locator('[data-slot=input-otp-slot]')).toHaveCount(6)
	await expectNoHorizontalScroll(page)
	await dialog.getByLabel('Код из письма').fill('123456')
	expect((await download).suggestedFilename()).toBe('skillquiz-stress-level.pdf')
	await expect(dialog).toBeHidden()
	expect(new URL(page.url()).pathname).toBe(path)
	expect(requests).toBe(1)
	const goals = await page.evaluate(() => (window as unknown as { __goals?: Array<{ goal: string }> }).__goals ?? [])
	expect(goals.filter(item => item.goal === 'pdf_download')).toHaveLength(1)
})

test('кабинет: код уже пришёл, а страница перезагрузилась', async ({ page }, info) => {
	await prepare(page)
	await mockAccount(page, { login: true, signedIn: false })
	let letters = 0
	await page.route('**/api/account/code', route => {
		letters++
		return route.fulfill({ json: { ok: true } })
	})
	await page.route('**/api/account/login', route => route.fulfill({ json: { rows: [] } }))
	await page.goto('/account')
	const have = page.getByRole('button', { name: 'Код уже есть' })
	await page.getByLabel('Почта').fill('anna@mail.ru')
	await press(info, have)
	await expect(page.getByText('Отметьте согласие')).toBeVisible()
	await press(info, page.locator('label[for="account-agree"]').first())
	await press(info, have)
	await page.getByLabel('Код из письма').pressSequentially('123456')
	await expect(page.getByRole('heading', { name: 'Вы вошли' })).toBeVisible()
	expect(letters, 'новое письмо не запрашивали').toBe(0)
})

test('кабинет: сеанс кончился на другом устройстве', async ({ page }) => {
	await prepare(page)
	await mockAccount(page, { login: true, signedIn: false })
	const now = Date.now()
	await withHistory(
		page,
		[
			{ quiz: 'stress-level', code: code(1), at: now },
			{ quiz: 'stress-level', code: code(3), at: now - DAY, synced: true }
		],
		{ 'sq:account': 'a•••@mail.ru' }
	)
	await page.goto('/account')
	await expect(page.getByLabel('Почта')).toBeVisible()
	// Копия кабинета стёрта, остался только результат, которого в кабинете не было
	const stored = await page.evaluate(() => [localStorage.getItem('sq:history'), localStorage.getItem('sq:account')])
	expect(stored).toEqual([JSON.stringify([{ quiz: 'stress-level', code: code(1), at: now }]), null])
})

test('кабинет: обложка, аватар и закладки сохраняются между визитами', async ({ page }, info) => {
	const errors = await prepare(page)
	await signedHistory(page)
	await withHistory(page, [{ quiz: 'stress-level', code: code(2), at: Date.now() }])
	let profile = { name: '', bio: '', avatar: 'star', cover: '#ffbf00', saved: [] as string[] }
	await page.route('**/api/account', route => {
		if (route.request().method() === 'PATCH') {
			const data = route.request().postDataJSON()
			if (data.quiz) profile.saved = data.saved ? [data.quiz] : []
			else profile = { ...profile, ...data }
			return route.fulfill({ json: profile })
		}
		return route.fulfill({ json: { login: true, signedIn: true, profile } })
	})
	await page.goto('/account')
	await press(info, page.getByRole('button', { name: 'Изменить профиль' }))
	const dialog = page.getByRole('dialog', { name: 'Изменить профиль' })
	await dialog.getByLabel('Имя').fill('Алексей Орлов')
	await dialog.getByLabel('О себе').fill('Люблю головоломки')
	await dialog.getByLabel('Файл аватара').setInputFiles('public/images/avatar.jpeg')
	await expect(dialog.getByRole('radio', { name: 'Фото' })).toBeChecked()
	await page.screenshot({ path: shot(info, 'account-editor') })
	await press(info, dialog.locator('label').filter({ has: page.getByRole('radio', { name: 'Цветок' }) }))
	await press(info, dialog.locator('label').filter({ has: page.getByRole('radio', { name: 'Мятный' }) }))
	await press(info, dialog.getByRole('button', { name: 'Сохранить' }))
	await expect(page.locator('h1')).toHaveText('Алексей Орлов')
	await expect(page.locator('header [data-slot=avatar-image]').first()).toHaveCSS('background-image', /bloom-still/)
	const toggle = page.getByRole('button', { name: /Сохранить в закладках/ })
	await press(info, toggle)
	await expect(toggle).toHaveAttribute('aria-pressed', 'true')
	await page.reload()
	await expect(page.locator('h1')).toHaveText('Алексей Орлов')
	await expect(page.getByText('Люблю головоломки')).toBeVisible()
	await expect(toggle).toHaveAttribute('aria-pressed', 'true')
	await expectNoHorizontalScroll(page)
	await page.screenshot({ path: shot(info, 'account-profile'), fullPage: true })
	await press(info, page.getByRole('button', { name: '1 сохранено' }))
	await expect(page.getByRole('radio', { name: 'Сохранённые' })).toBeChecked()
	await press(info, toggle)
	await expect(page.getByText(/Нажмите на закладку/)).toBeVisible()
	await press(info, page.locator('[data-slot=tabs-trigger]').filter({ hasText: 'Начатые' }))
	await expect(page.getByText('У вас нет начатых тестов.')).toBeVisible()
	await press(info, page.locator('[data-slot=tabs-trigger]').filter({ hasText: 'Прогресс' }))
	await expect(page.locator('[data-slot=tabs]').getByRole('heading', { name: /Пройдено 1 из/ })).toBeVisible()
	await press(info, page.getByRole('button', { name: 'Изменить аватар' }))
	await dialog.getByLabel('Имя').fill('Несохранённое')
	await page.keyboard.press('Escape')
	await expect(dialog).toBeHidden()
	await press(info, page.getByRole('button', { name: 'Изменить профиль' }))
	await expect(dialog.getByLabel('Имя')).toHaveValue('Алексей Орлов')
	await expect(dialog.getByLabel('Имя')).not.toHaveAttribute('value', 'Алексей Орлов')
	expect(errors).toEqual([])
})

test('кабинет: вкладки GooseUI сохраняют отступы при наведении и переключении', async ({ page }, info) => {
	const errors = await prepare(page)
	await signedHistory(page)
	await page.goto('/account')
	const tabs = page.getByRole('radiogroup', { name: 'Раздел профиля' })
	const drafts = tabs.locator('label').filter({ hasText: 'Начатые' })
	const saved = tabs.locator('label').filter({ hasText: 'Сохранённые' })
	await expect(tabs).toBeVisible()
	const strip = page.locator('#profile-tabs')
	expect(await strip.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
	await press(info, saved)
	await expect(saved.getByRole('radio')).toBeChecked()
	await expect(page.getByText(/Нажмите на закладку/)).toBeVisible()
	if (!info.project.use.hasTouch) {
		await drafts.hover()
		await expect(drafts).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
		await expect(saved.getByRole('radio')).toBeChecked()
	}
	const padding = await drafts.evaluate(element => {
		const style = getComputedStyle(element)
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
		return [parseFloat(style.paddingLeft) / rem, parseFloat(style.paddingRight) / rem]
	})
	expect(padding).toEqual([0.75, 0.75])
	await page.screenshot({ path: shot(info, 'account-tabs') })
	await saved.getByRole('radio').press('ArrowLeft')
	await expect(drafts.getByRole('radio')).toBeFocused()
	await expect(drafts.getByRole('radio')).toBeChecked()
	await expect(page.getByText('У вас нет начатых тестов.')).toBeVisible()
	await press(info, tabs.locator('label').filter({ hasText: 'Прогресс' }))
	await expect(tabs.getByRole('radio', { name: 'Прогресс' })).toBeChecked()
	await expectNoHorizontalScroll(page)
	expect(errors).toEqual([])
})
