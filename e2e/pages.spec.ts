import { test, expect } from '@playwright/test'
import { readdirSync } from 'fs'
import { getPostBySlug } from '../lib/api'
import { CATEGORY_IDS } from '../lib/quiz/categories'
import { CATEGORY_UI } from '../lib/quiz/category-ui'
import { expectNoBadText, expectNoHorizontalScroll, prepare, press, shot, SITE_URL } from './helpers'

const posts = readdirSync('_posts').filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''))

const PAGES: Array<[string, string]> = [
	['home', '/'],
	['catalog', '/tests'],
	...CATEGORY_IDS.map(c => [`category-${c}`, `/tests/category/${c}`] as [string, string]),
	['blog', '/blog'],
	...posts.map(p => [`post-${p}`, `/blog/${p}`] as [string, string]),
	['about', '/about'],
	['contact', '/contact'],
	['account', '/account'],
	['sitemap', '/sitemap'],
	['privacy', '/privacy'],
	['terms', '/terms']
]

for (const [name, path] of PAGES) {
	test(`страница ${path}`, async ({ page }, info) => {
		const errors = await prepare(page)
		const res = await page.goto(path)
		expect(res?.status()).toBe(200)
		await expect(page.locator('h1')).toHaveCount(1)
		await expect(page.locator('header[data-site-header]')).toBeVisible()
		await expect(page.locator('footer')).toBeVisible()
		if (path === '/blog') {
			const covers = page.locator('main a[href^="/blog/"] img')
			await expect(covers).toHaveCount(posts.length)
			await covers.first().evaluate((img: HTMLImageElement) => img.decode())
		}
		if (path.startsWith('/blog/')) {
			const article = page.getByRole('article')
			await article.locator('img').first().evaluate((img: HTMLImageElement) => img.decode())
			const links = article.getByRole('link', { name: 'Пройти тест' })
			await expect(links.first()).toBeVisible()
			const carousel = article.locator('[data-slot="carousel"]:visible')
			if (info.project.name === 'desktop') {
				await expect(carousel).toHaveCount(0)
			} else {
				const tests = getPostBySlug(path.slice('/blog/'.length))!.tests
				await expect(carousel).toHaveCount(tests.length > 1 ? 1 : 0)
				const targets = await page.getByRole('link', { name: 'Пройти тест' })
					.evaluateAll(els => els.map(el => el.getAttribute('href')))
				expect(targets).toEqual(tests.map(slug => `/tests/${slug}`))
			}
		}
		const title = await page.title()
		expect(title.length).toBeGreaterThan(10)
		expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toContain(SITE_URL)
		// Картинка для соцсетей должна быть у каждой страницы: openGraph страницы легко затирает общую
		await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute('content', /opengraph-image/)
		await expectNoBadText(page)
		await expectNoHorizontalScroll(page)
		await page.screenshot({ path: shot(info, name) })
		expect(errors, errors.join('\n')).toEqual([])
	})
}

test('карусель в статье переключает тесты и открывает выбранный', async ({ page }, info) => {
	test.skip(info.project.name === 'desktop', 'На компьютере тесты перечислены в боковой колонке')
	await prepare(page)
	await page.goto('/blog/kak-vybrat-iz-dvuh-variantov')
	const carousel = page.getByRole('region', { name: 'Тесты из статьи' })
	const prev = carousel.getByRole('button', { name: 'Предыдущий тест' })
	const next = carousel.getByRole('button', { name: 'Следующий тест' })
	await expect(prev).toBeDisabled()
	await press(info, next)
	await expect(next).toBeDisabled()
	await expect(carousel.locator('[data-carousel-current]')).toHaveText('2')
	await press(info, prev)
	await expect(prev).toBeDisabled()
	await press(info, next)
	await expect(next).toBeDisabled()
	const link = carousel.getByRole('link', { name: 'Пройти тест' }).nth(1)
	await expect(link).toBeInViewport({ ratio: 1 })
	await press(info, link)
	await expect(page).toHaveURL(/\/tests\/cognitive-biases$/)
})

test('сайдбары: разделы у теста, тесты у статьи', async ({ page }, info) => {
	await prepare(page)
	await page.goto('/tests/stress-level')
	const nav = page.getByRole('navigation', { name: 'Все тесты по разделам' })
	if (info.project.name !== 'desktop') {
		await expect(nav).toBeHidden()
		return
	}
	await expect(nav.locator('[aria-current="page"]')).toHaveText('Уровень стресса')
	// Меню на месте и на вопросах, и в результате, в одной и той же точке
	const x = (await nav.boundingBox())?.x
	await page.getByRole('button', { name: 'Начать тест' }).click()
	await expect(page.getByTestId('quiz-question')).toBeVisible()
	await expect(nav).toBeVisible()
	expect((await nav.boundingBox())?.x).toBe(x)
	await page.goto('/tests/stress-level/result/a' + '2'.repeat(25))
	await expect(nav).toBeVisible()
	expect((await nav.boundingBox())?.x).toBe(x)
	await nav.getByText('Отношения', { exact: true }).click()
	await nav.getByRole('link', { name: 'Язык любви' }).click()
	await expect(page).toHaveURL(/\/tests\/love-language$/)
	await page.goto(`/blog/${posts[0]}`)
	await expect(page.getByRole('region', { name: 'Тесты из статьи' })).toBeVisible()
})

test('форма заявки: телефон уходит с заявкой, но в разметке его нет', async ({ page }, info) => {
	await prepare(page)
	let sent: Record<string, unknown> = {}
	await page.route('**/api/lead', route => {
		sent = route.request().postDataJSON()
		return route.fulfill({ json: { ok: true } })
	})
	await page.goto('/')
	const form = page.locator('form').filter({ has: page.getByLabel('Телефон') })
	await expect(form).toHaveClass(/ym-hide-content/)
	await expect(form).toHaveAttribute('novalidate', '')
	await form.getByLabel('Имя').fill('   ')
	await press(info, form.getByRole('button', { name: 'Оставить заявку' }))
	await expect(form.getByLabel('Имя')).toBeFocused()
	await expect(form.getByText('Напишите, как к вам обращаться')).toBeVisible()
	await expect(form.getByText('Укажите телефон')).toBeVisible()
	await expect(form.getByText('Отметьте согласие')).toBeVisible()
	expect(sent).toEqual({})
	await form.getByLabel('Имя').fill('Анна')
	await expect(form.getByText('Напишите, как к вам обращаться')).toBeHidden()
	await form.getByLabel('Телефон').pressSequentially('9161234567')
	await expect(form.getByLabel('Телефон')).toHaveValue('(916) 123-45-67')
	// Вебвизор записывает атрибуты даже у скрытых полей, прячет он только само поле телефона
	const leaks = await form.evaluate(
		el =>
			[...el.querySelectorAll('*:not([type=tel])')].filter(node =>
				[...node.attributes].some(({ value }) => value.replace(/\D/g, '').includes('9161234567'))
			).length
	)
	expect(leaks).toBe(0)
	await press(info, form.locator('label[for="lead-agree"]').first())
	await press(info, form.getByRole('button', { name: 'Оставить заявку' }))
	await expect(page.getByText('Заявка отправлена')).toBeVisible()
	expect(sent).toMatchObject({ name: 'Анна', phone: '+79161234567', agree: true })
})

test('404 для несуществующей страницы', async ({ page }, info) => {
	const errors = await prepare(page)
	const res = await page.goto('/net-takoy-stranicy')
	expect(res?.status()).toBe(404)
	await expect(page.locator('h1')).toHaveText('Такой страницы нет')
	await expectNoHorizontalScroll(page)
	await page.screenshot({ path: shot(info, '404') })
	expect((await page.goto('/tests/net-takogo-testa'))?.status()).toBe(404)
	expect((await page.goto('/tests/stress-level/result/zzz'))?.status()).toBe(404)
	expect(errors.filter(e => !e.includes('404'))).toEqual([])
})

test('поиск выделяет совпадения в плитке и в списке', async ({ page }, info) => {
	await prepare(page)
	await page.goto('/tests')
	const search = page.getByLabel('Поиск по тестам')
	const card = page.locator('main a[href="/tests/personality-type"]')
	await search.fill('  большая ')
	await expect(card.locator('mark')).toHaveText('Большая')
	await press(info, page.locator('label').filter({ has: page.getByLabel('Списком') }))
	await search.fill('ПЯТЕРКА')
	await expect(card.locator('mark')).toHaveText('пятёрка')
	await search.fill('открытость опыту')
	await expect(card.locator('mark')).toHaveText(['открытость', 'опыту'])
	await search.fill('складывается')
	await expect(card.locator('mark')).toHaveText('складывается')
	await search.fill('[.*')
	await expect(page.getByText('Ничего не нашлось.', { exact: false })).toBeVisible()
	await press(info, page.getByLabel('Очистить поиск'))
	await expect(card).toBeVisible()
	await expect(card.locator('mark')).toHaveCount(0)
	await expectNoHorizontalScroll(page)
})

test('меню и поиск по каталогу', async ({ page }, info) => {
	await prepare(page)
	await page.goto('/tests')
	await page.getByLabel('Поиск по тестам').fill('стресс')
	await expect(page.locator('a[href="/tests/stress-level"]').first()).toBeVisible()
	if (info.project.use.isMobile) {
		await press(info, page.getByLabel('Открыть меню'))
		const menu = page.getByRole('navigation', { name: 'Мобильная навигация' })
		await expect(menu).toBeVisible()
		await expect(menu.locator('[aria-current="page"]')).toHaveText('Все тесты')
		const rows = await menu.getByRole('link').evaluateAll(links => links.map(link => link.getBoundingClientRect().top))
		expect(rows[0]).toBe(rows[1])
		expect(rows.at(-1)).toBeGreaterThan(rows[0])
		await page.screenshot({ path: shot(info, 'menu') })
		await press(info, menu.getByRole('link', { name: 'Блог' }))
		await expect(page).toHaveURL(/\/blog$/)
		await expect(menu).toBeHidden()
	}
})

test('мобильное меню: категории, закрытие, возврат фокуса и смена ширины', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.goto('/tests')
	const trigger = page.getByRole('button', { name: 'Открыть меню' })
	const dialog = page.getByRole('dialog', { name: 'Меню' })
	if (!info.project.use.isMobile) {
		await expect(trigger).toBeHidden()
		await expect(page.getByRole('navigation', { name: 'Основная навигация' })).toBeVisible()
		return
	}
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await trigger.focus()
	await page.keyboard.press('Enter')
	await expect(dialog).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(trigger).toBeFocused()
	await press(info, trigger)
	await press(info, dialog.getByRole('button', { name: 'Закрыть меню' }))
	await expect(dialog).toBeHidden()
	await press(info, trigger)
	const categories = dialog.getByRole('navigation', { name: 'Категории' })
	await expect(categories.getByRole('link')).toHaveCount(CATEGORY_IDS.length)
	for (const id of CATEGORY_IDS) {
		const figure = categories.locator(`a[href="/tests/category/${id}"] img`)
		await expect(figure).toHaveAttribute('src', `/images/figures/${CATEGORY_UI[id].figure}-still.webp`)
		await figure.evaluate((image: HTMLImageElement) => image.decode())
	}
	await expect(categories).not.toContainText(/\p{Extended_Pictographic}/u)
	await press(info, categories.getByRole('link', { name: 'Деньги и финансы' }))
	await expect(page).toHaveURL(/\/tests\/category\/finance$/)
	await expect(dialog).toBeHidden()
	await press(info, trigger)
	await expect(categories.locator('[aria-current="page"]')).toContainText('Деньги и финансы')
	await page.setViewportSize({ width: 852, height: 393 })
	await expect(dialog).toBeHidden()
	await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
	expect(errors).toEqual([])
})

test('карта сайта в подвале содержит все страницы из XML', async ({ page, request }) => {
	await prepare(page)
	await page.goto('/')
	await page.locator('footer').getByRole('link', { name: 'Карта сайта' }).click()
	await expect(page).toHaveURL(/\/sitemap$/)
	const xml = await (await request.get('/sitemap.xml')).text()
	const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => new URL(m[1]).pathname)
	const links = await page.locator('main a[href]').evaluateAll(items =>
		items.map(item => item.getAttribute('href')).filter(href => href !== '/sitemap.xml')
	)
	expect(new Set(urls).size).toBe(urls.length)
	expect([...links, '/sitemap'].sort()).toEqual(urls.sort())
	expect(xml).not.toMatch(/\/result\/|\/catalog-lab|\/anchor-lab/)
})

test('оглавление статьи ведёт к разделу под шапкой', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.goto('/blog/kak-ne-otvechat-na-rabochie-soobshcheniya-vecherom')
	const nav = page.getByRole('navigation', { name: 'Оглавление' })
	const headings = page.locator('article h2[id^="section-"]')
	await expect(nav.getByRole('link')).toHaveText(await headings.allTextContents())
	await expect(nav.locator('[aria-current="location"]')).toHaveCount(1)
	const link = nav.getByRole('link').nth(1)
	await press(info, link)
	await expect(page).toHaveURL(/#section-2$/)
	await expect(headings.nth(1)).toBeFocused()
	await expect.poll(() => headings.nth(1).evaluate(h => Math.round(h.getBoundingClientRect().top))).toBe(88)
	await expect(link).toHaveAttribute('aria-current', 'location')
	await page.reload()
	await expect(link).toHaveAttribute('aria-current', 'location')
	await expect(headings.nth(1)).toBeInViewport()
	expect(errors).toEqual([])
})

test('блог сохраняет рубрику и сбрасывает пустой поиск', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.goto('/blog')
	const cards = page.locator('main a[href^="/blog/"]')
	await expect(cards).toHaveCount(posts.length)
	const filters = page.getByRole('navigation', { name: 'Рубрики блога' })
	await press(info, filters.getByRole('button', { name: /Финансы/ }))
	await expect(page).toHaveURL(/category=finance/)
	await page.reload()
	await expect(filters.getByRole('button', { name: /Финансы/ })).toHaveAttribute('aria-pressed', 'true')
	await page.getByRole('searchbox').fill('На сколько месяцев хватит')
	await expect(cards).toHaveCount(1)
	await expect(cards).toHaveAttribute('href', '/blog/na-skolko-hvatit-finansovoy-podushki')
	await page.getByRole('searchbox').fill('несуществующаястатья')
	await press(info, page.getByRole('button', { name: 'Сбросить фильтры' }))
	await expect(cards).toHaveCount(posts.length)
	await expect(page).toHaveURL(/\/blog$/)
	expect(errors).toEqual([])
})

test('служебные файлы SEO', async ({ request }) => {
	const sitemap = await request.get('/sitemap.xml')
	expect(sitemap.status()).toBe(200)
	const xml = await sitemap.text()
	expect(xml).toContain(`${SITE_URL}/tests/stress-level`)
	expect(xml).toContain(`${SITE_URL}/blog/`)
	const robots = await (await request.get('/robots.txt')).text()
	// Превью закрыто от поисковиков в nginx: иначе в поиске появится вторая копия сайта
	if (SITE_URL.includes('//preview.')) expect(robots.trim()).toBe('User-agent: *\nDisallow: /')
	else expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
	const feed = await request.get('/rss.xml')
	expect(feed.headers()['content-type']).toContain('rss')
	const rss = await feed.text()
	for (const slug of posts) {
		const url = `${SITE_URL}/blog/${slug}`
		expect(xml).toContain(`<loc>${url}</loc>`)
		expect(rss).toContain(`<link>${url}</link>`)
	}
	expect(await (await request.get('/llms.txt')).text()).toContain('# SkillQuiz')
	const og = await request.get('/tests/stress-level/opengraph-image')
	expect(og.status()).toBe(200)
	expect(og.headers()['content-type']).toContain('image/png')
	const res = await request.get('/tests/stress-level/result/a' + '2'.repeat(25) + '/opengraph-image')
	expect(res.status()).toBe(200)
})

test('каталог: подсветка переходит между рядами, подписи остаются на месте', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/tests')
	const nav = page.getByRole('navigation', { name: 'Разделы тестов' })
	const links = nav.getByRole('link')
	await expect(links).toHaveCount(8)
	await page.evaluate(() => document.fonts.ready)
	const positions = () => links.evaluateAll((items: HTMLAnchorElement[]) =>
		items.map(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]))
	const marker = nav.locator('[data-category-marker]')
	const active = nav.locator('a[aria-current="page"]')
	const aligned = async () => {
		await expect.poll(() => marker.boundingBox()).toEqual(await active.boundingBox())
	}
	await aligned()
	const transitions = await marker.evaluateHandle(el => {
		const properties: string[] = []
		el.addEventListener('transitionrun', event => properties.push((event as TransitionEvent).propertyName))
		return properties
	})
	const before = await positions()
	await press(info, nav.getByRole('link', { name: /Привычки/ }))
	await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', '/tests/category/productivity')
	await aligned()
	const moves = await transitions.jsonValue()
	expect(moves).toContain('top')
	expect(await positions()).toEqual(before)
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await press(info, nav.getByRole('link', { name: /Личность/ }))
	await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', '/tests/category/personality')
	await aligned()
	expect(await transitions.jsonValue()).toEqual(moves)
	await page.goBack()
	await expect(active).toHaveAttribute('href', '/tests/category/productivity')
	await aligned()
	expect(await positions()).toEqual(before)
	expect(errors).toEqual([])
})

test('каталог: заголовок перетекает при смене раздела и очищается после', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/tests')
	const title = page.locator('[data-catalog-title]')
	const ghost = title.locator('> [aria-hidden="true"]').first()
	await expect(ghost).toHaveText('')
	// Записываем всё, что появлялось в слое прошлого заголовка: сама анимация длится 0,6 с
	await page.evaluate(() => {
		const w = window as unknown as { seen: string[] }
		w.seen = []
		new MutationObserver(() => {
			const text = document.querySelector('[data-catalog-title] > [aria-hidden="true"]')?.textContent
			if (text) w.seen.push(text)
		}).observe(document.body, { childList: true, subtree: true, characterData: true })
	})
	const nav = page.getByRole('navigation', { name: 'Разделы тестов' })
	await press(info, nav.getByRole('link', { name: /Привычки/ }))
	await expect(page.locator('h1')).not.toHaveText('Все тесты')
	await expect(ghost).toHaveText('')
	await expect(title).not.toHaveAttribute('style', /filter/)
	expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toContain('Все тесты')
	await expect(page.locator('h1')).toHaveCount(1)
	expect(errors).toEqual([])
})

test('переход между страницами: шапка на месте, новая страница открыта сверху', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/blog')
	// Имена анимаций перехода по кадрам: сам переход длится 0,4 с
	await page.evaluate(() => {
		const w = window as unknown as { seen: string[] }
		w.seen = []
		const tick = () => {
			for (const a of document.getAnimations()) if (a instanceof CSSAnimation) w.seen.push(a.animationName)
			requestAnimationFrame(tick)
		}
		tick()
	})
	await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
	await press(info, page.locator('main a[href^="/blog/"]').first())
	await expect(page).toHaveURL(/\/blog\/.+/)
	await expect(page.locator('h1')).toHaveCount(1)
	await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toContain('page-in')
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
	await expect(page.locator('[data-site-header]')).toBeInViewport()
	await page.goBack()
	await expect(page.locator('h1')).toHaveText('Блог')
	expect(errors).toEqual([])
})

test('главная: каждая карточка «Как устроены тесты» помещается под шапкой телефона', async ({ page }, info) => {
	test.skip(info.project.name === 'desktop', 'Проверяем мобильную раскладку')
	const errors = await prepare(page)
	await page.goto('/')
	await page.evaluate(() => document.fonts.ready)
	const cards = page.getByRole('region', { name: 'Как устроены тесты' }).getByRole('listitem')
	await expect(cards).toHaveCount(3)
	// Высота видимой части страницы с открытыми панелями мобильного браузера.
	for (const viewport of [{ width: 393, height: 666 }, { width: 375, height: 552 }, { width: 320, height: 480 }]) {
		await page.setViewportSize(viewport)
		const header = await page.locator('[data-site-header]').evaluate(el => el.getBoundingClientRect().height)
		const heights = await cards.evaluateAll(els => els.map(el => el.getBoundingClientRect().height))
		expect(Math.max(...heights) + header).toBeLessThanOrEqual(viewport.height)
		await expectNoHorizontalScroll(page)
	}
	expect(errors).toEqual([])
})

test('главная: при смене слов заголовок и кнопки не сдвигаются', async ({ page }) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/')
	await page.evaluate(() => document.fonts.ready)
	const morph = page.locator('.home-heading [data-slot="text-morph"]')
	await expect(morph).toHaveAttribute('data-variant', 'liquid')
	const bounds = () => page.locator('.home-heading, .home-heading > *, .home-heading + p, main section a[href="/tests"]').evaluateAll(nodes =>
		nodes.map(node => {
			const { x, y, width, height } = node.getBoundingClientRect()
			return [x, y, width, height]
		})
	)
	const before = await bounds()
	// Начало, середина и конец перехода от «стресс» к «привязанность».
	for (const time of [4400, 6150, 6600]) {
		await morph.evaluate((node, ms) => {
			for (const animation of node.getAnimations({ subtree: true })) {
				animation.pause()
				animation.currentTime = ms
			}
		}, time)
		expect(await bounds()).toEqual(before)
	}
	await expect(morph.getByText('привязанность', { exact: true })).toHaveCSS('opacity', '1')
	expect(errors).toEqual([])
})

test('каталог показывает описание сразу без ожидания JavaScript', async ({ browser, baseURL }) => {
	const page = await browser.newPage({ baseURL, javaScriptEnabled: false, reducedMotion: 'no-preference' })
	try {
		for (const url of ['/tests', `/tests/category/${CATEGORY_IDS[0]}`]) {
			await page.goto(url)
			const description = page.locator('[data-catalog-hero] p')
			await expect(description).toHaveCSS('animation-name', 'none')
			await expect(description).toHaveCSS('opacity', '1')
		}
	} finally {
		await page.close()
	}
})

test('секундомер IQ учитывает перерыв и сбрасывается при новом старте', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
	await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
	const start = Date.now()
	await page.clock.setFixedTime(start)
	await page.goto('/tests/iq')
	await press(info, page.getByTestId('quiz-begin'))
	const timer = page.getByTestId('quiz-timer')
	await expect(timer).toHaveText('00:00')
	await page.clock.setFixedTime(start + 3_723_000)
	await page.keyboard.press('1')
	await expect(page.getByTestId('quiz-counter')).toHaveText('2 из 30')
	await expect(timer).toHaveText('1:02:03')
	await expectNoHorizontalScroll(page)
	await page.getByTestId('quiz-question').screenshot({ path: shot(info, 'iq-dark') })
	await press(info, page.getByRole('button', { name: 'Сначала', exact: true }))
	await expect(timer).toHaveText('00:00')
	await expect(page.getByTestId('quiz-counter')).toHaveText('1 из 30')
	expect(errors).toEqual([])
})

test('шкала стресса, плавные переходы и поповер без сдвига', async ({page}, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/tests/stress-level/result/a' + '3'.repeat(12) + '0'.repeat(13))
	await page.evaluate(() => document.fonts.ready)
	await expect(page.getByTestId('result-value')).toHaveText('48%')
	const gauge = page.locator('[data-block=gauge]')
	await expect(gauge).toContainText('36 из 75')
	await expect(gauge.locator('[aria-current=true]')).toContainText('от 47%')
	await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
	await expect(page.getByTestId('result-comparison')).not.toContainText('Загружаем')
	const trigger = page.getByTestId('share-open')
	await trigger.scrollIntoViewIfNeeded()
	const box = () => gauge.evaluate(el => el.getBoundingClientRect().top + scrollY)
	const before = await box()
	await press(info, trigger)
	const popover = page.getByRole('dialog', { name: 'Поделиться результатом' })
	await expect(popover).toBeVisible()
	await expect(popover).toBeInViewport({ ratio: 0.99 })
	expect(await box()).toBeCloseTo(before)
	await page.screenshot({path:shot(info, 'share-open')})
	await page.keyboard.press('Escape')
	await expect(popover).toBeHidden()
	await expect(trigger).toBeFocused()
	await press(info, page.getByRole('link',{ name: 'Советы', exact: true }))
	await expect(page.locator('[data-block=recommendations] h2')).toBeInViewport()
	await expectNoHorizontalScroll(page)
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto')
	expect(errors).toEqual([])
})

test('счётчики в каталоге и перед стартом, один запрос на все карточки', async ({ page }, info) => {
	const errors = await prepare(page)
	let requests = 0
	await page.route('**/api/quiz-counts', route => {
		requests++
		return route.fulfill({ json: {
			'stress-level': { total: 1458, people: 1252, tracked: 1458 },
			'personality-type': { total: 21, people: 0, tracked: 0 }
		} })
	})
	await page.goto('/tests')
	const card = page.locator('a[href="/tests/stress-level"]').filter({ has: page.getByTestId('completion-count') }).first()
	await expect(card.getByTestId('completion-count')).toHaveText('1 252 человека')
	await expect(page.locator('a[href="/tests/personality-type"]').getByTestId('completion-count').first()).toHaveText('21 прохождение')
	await expectNoHorizontalScroll(page)
	await card.screenshot({path:shot(info, 'count-card')})
	expect(requests).toBe(1)
	await press(info, card)
	const start = page.getByTestId('quiz-start')
	await expect(start.getByTestId('completion-count')).toHaveText('Прошли 1 252 человека')
	await expectNoHorizontalScroll(page)
	await start.screenshot({path:shot(info, 'count-start')})
	expect(errors).toEqual([])
})

test('рейтинг статьи: выбор звезды, повтор после ошибки и сохранение голоса', async ({ page }, info) => {
	await prepare(page)
	const votes: { voteId: string; value: number }[] = []
	await page.route('**/api/blog-stats*', route => {
		const request = route.request()
		if (request.method() === 'POST') {
			const action = request.postDataJSON()
			if (action.action === 'rate') {
				votes.push(action)
				if (votes.length === 1) return route.fulfill({ status: 503 })
			}
		}
		return route.fulfill({
			json: { views: 135, rating: votes.length > 1 ? 4.5 : 4, ratingCount: votes.length > 1 ? 2 : 1 }
		})
	})
	await page.goto('/blog/kak-perestat-revnovat')
	const stats = page.getByTestId('article-stats')
	await expect(stats).toContainText('135 просмотров')
	await expect(stats.getByRole('radio')).toHaveCount(5)
	await expectNoHorizontalScroll(page)
	if (info.project.use.isMobile) {
		await press(info, stats.locator('label').last())
	} else {
		const stars = stats.getByRole('img', { name: /Средняя оценка/ })
		const fill = (n: number) => stars.locator(':scope > span').nth(n - 1).locator('span')
		await stats.locator('label').nth(1).hover()
		await expect(stars).toHaveCSS('opacity', '1')
		await expect(fill(3)).toHaveCSS('width', '0px')
		await page.locator('article h1').hover()
		await expect(fill(3)).toHaveCSS('width', '24px')
		await stats.getByRole('radio').first().focus()
		await page.keyboard.press('End')
		await expect(fill(5)).toHaveCSS('width', '24px')
		await expect(stats.getByRole('radio').last()).toBeFocused()
		expect(votes).toHaveLength(0)
		await page.keyboard.press('Enter')
	}
	await expect(page.getByText('Не удалось сохранить оценку. Попробуйте ещё раз')).toBeVisible()
	await press(info, stats.locator('label').last())
	await expect(stats.getByRole('radio')).toHaveCount(0)
	await expect(stats).toContainText('2 оценки, средняя оценка 4,5 из 5')
	expect(votes.map(vote => vote.value)).toEqual([5, 5])
	expect(votes[0].voteId).toBe(votes[1].voteId)
	await page.reload()
	await expect(stats).toContainText('4,5')
	await expect(stats.getByRole('radio')).toHaveCount(0)
})

test('ползунок не подтверждает ответ при движении, сохраняет выбор и работает со стрелками', async ({ page }, info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: info.project.name === 'desktop' ? 'dark' : 'light' })
	if (info.project.name === 'desktop') await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
	await page.goto('/tests/stress-level')
	await press(info, page.getByTestId('quiz-begin'))
	const slider = page.getByRole('slider')
	const next = page.getByTestId('quiz-forward')
	const labels = page.getByTestId('scale-label')
	await expect(labels).toHaveCount(4)
	await expect(page.locator('[data-layout=slider] button[aria-pressed=true]')).toHaveCount(0)
	await expect(next).toBeDisabled()
	await expect(slider).toHaveAttribute('aria-valuetext', 'Выберите ответ')
	await press(info, labels.first())
	await expect(labels.first()).toHaveAttribute('aria-pressed', 'true')
	await expect(slider).toHaveValue('0')
	await press(info, labels.nth(1))
	await expect(slider).toHaveValue('1')
	await press(info, next)
	await expect(page.getByTestId('quiz-counter')).toHaveText('2 из 25')
	await slider.press('End')
	await expect(labels.last()).toHaveAttribute('aria-pressed', 'true')
	await slider.press('ArrowLeft')
	await expect(slider).toHaveValue('2')
	await page.reload()
	await expect(page.getByTestId('quiz-counter')).toHaveText('2 из 25')
	await expect(slider).toHaveValue('2')
	await slider.press('Enter')
	await expect(page.getByTestId('quiz-counter')).toHaveText('3 из 25')
	await press(info, page.getByTestId('quiz-back'))
	await expect(slider).toHaveValue('2')
	for (let i = 2; i < 14; i++) {
		await page.keyboard.press('2')
		await press(info, next)
		await expect(page.getByTestId('quiz-counter')).toHaveText(`${i + 1} из 25`)
	}
	if (info.project.name === 'desktop') {
		await expect(page.locator('html')).toHaveClass(/dark/)
		await slider.press('Home')
		await expect(slider).toHaveValue('0')
		// Совмещаем начало страницы и окна для координат CDP и мыши.
		await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
		await slider.scrollIntoViewIfNeeded()
		const box = await slider.boundingBox()
		if (!box) throw new Error('Нет дорожки ползунка')
		const y = box.y + box.height / 2
		// В Chrome сам бегунок находится в теневом DOM браузера, отдельно от input.
		const cdp = await page.context().newCDPSession(page)
		await cdp.send('DOM.enable')
		await cdp.send('CSS.enable')
		await cdp.send('DOM.getDocument')
		const cursorAt = async (x: number) => {
			await page.mouse.move(x, y)
			const { backendNodeId } = await cdp.send('DOM.getNodeForLocation', {
				x: Math.round(x), y: Math.round(y), includeUserAgentShadowDOM: true
			})
			const { nodeIds } = await cdp.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [backendNodeId] })
			const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId: nodeIds[0] })
			return computedStyle.find(rule => rule.name === 'cursor')?.value
		}
		expect(await cursorAt(box.x + box.width / 2)).toBe('pointer')
		const radius = box.height / 2
		expect(await cursorAt(box.x + radius)).toBe('grab')
		await page.mouse.down()
		expect(await cursorAt(box.x + radius)).toBe('grabbing')
		// В промежутке между ответами мышь уже на дорожке, а бегунок ещё на первой отметке.
		expect(await cursorAt(box.x + box.width / 10)).toBe('grabbing')
		await page.mouse.move(box.x + box.width - radius, y, { steps: 12 })
		await page.mouse.up()
		expect(await cursorAt(box.x + box.width - radius)).toBe('grab')
		expect(await cursorAt(box.x + box.width / 2)).toBe('pointer')
		await cdp.detach()
		await expect(slider).toHaveValue('3')
		await slider.press('ArrowLeft')
		await slider.press('ArrowLeft')
	} else await slider.press('Space')
	await expect(slider).toHaveAttribute('aria-valuetext', 'Очень редко')
	await expectNoHorizontalScroll(page)
	await page.getByTestId('quiz-question').screenshot({ path: shot(info, 'slider-stress') })
	expect(errors).toEqual([])
})

test('классический магнит плавно ведёт бегунок и записывает целый ответ при отпускании', async ({page},info) => {
	const errors = await prepare(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await page.goto('/tests/stress-level')
	await press(info, page.getByTestId('quiz-begin'))
	const slider = page.getByRole('slider')
	await slider.scrollIntoViewIfNeeded()
	const box = await slider.boundingBox()
	if (!box) throw new Error('Нет дорожки ползунка')
	const point = (step: number) => ({
		x: box.x + box.height / 2 + step * (box.width - box.height) / 3,
		y: box.y + box.height / 2
	})
	const marks = page.getByTestId('scale-marks').locator('span')
	await expect(marks).toHaveCount(4)
	for (const [index, mark] of (await marks.all()).entries()) {
		await expect(mark).toBeVisible()
		const tick = await mark.boundingBox()
		if (!tick) throw new Error('Нет отметки на шкале')
		expect(Math.abs(tick.x + tick.width / 2 - point(index).x)).toBeLessThan(1)
		expect(Math.abs(tick.y + tick.height / 2 - point(index).y)).toBeLessThan(1)
		const caption = await page.getByTestId('scale-label').nth(index).boundingBox()
		if (!caption) throw new Error('Нет подписи')
		if (caption.width < box.width) {
			expect(Math.abs(caption.x + caption.width / 2 - point(index).x)).toBeLessThan(1)
		}
	}
	const start = point(1)
	const end = point(2.25)
	const touch = info.project.use.hasTouch ? await page.context().newCDPSession(page) : null
	if (touch) {
		await touch.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [start]})
		await touch.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [end]})
	} else {
		await page.mouse.move(start.x, start.y)
		await page.mouse.down()
		await page.mouse.move(end.x, end.y, {steps: 10})
	}
	await expect(slider).toHaveAttribute('aria-valuetext', 'Часто')
	await expect.poll(async () => Number(await slider.inputValue())).toBeCloseTo(2.116, 1)
	await expect(marks).toHaveCount(4)
	await expect(page.getByTestId('quiz-forward')).toBeDisabled()
	if (touch) {
		await touch.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []})
		await touch.detach()
	} else await page.mouse.up()
	await expect(slider).toHaveValue('2')
	await expect(slider).toHaveAttribute('step', '1')
	await expect(page.getByTestId('quiz-forward')).toBeEnabled()
	await page.reload()
	await expect(slider).toHaveValue('2')
	await expect(slider).toHaveAttribute('aria-valuetext', 'Часто')
	expect(errors).toEqual([])
})
