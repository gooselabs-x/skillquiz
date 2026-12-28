import { expect, test } from '@playwright/test'
import { prepare, SITE_URL } from './helpers'

test('SEO всех страниц в sitemap без JavaScript', async ({ request }) => {
	const xml = await (await request.get('/sitemap.xml')).text()
	const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1])
	expect(urls.length).toBeGreaterThan(40)
	const titles = new Set<string>()
	const descriptions = new Set<string>()
	for (const url of urls) {
		const res = await request.get(new URL(url).pathname, { maxRedirects: 0 })
		expect(res.status(), url).toBe(200)
		const html = await res.text()
		const canonical = url === SITE_URL + '/' ? SITE_URL : url
		const head = html.split('</head>')[0]
		expect(head, url).toContain(`rel="canonical" href="${canonical}"`)
		expect(head, url).toContain(`property="og:url" content="${canonical}"`)
		expect(head, url).toContain(`rel="alternate" type="application/rss+xml" href="${SITE_URL}/rss.xml"`)
		expect(head, url).toContain(`property="og:image" content="${SITE_URL}/`)
		expect(head.includes('noindex'), url).toBe(SITE_URL.includes('//preview.'))
		const title = head.match(/<title>(.+?)<\/title>/)?.[1]
		const desc = head.match(/name="description" content="([^"]+)"/)?.[1]
		expect(title, url).toBeTruthy()
		expect(desc, url).toBeTruthy()
		titles.add(title!)
		descriptions.add(desc!)
		expect(head, url).toContain(`name="twitter:description" content="${desc}"`)
		expect(html.match(/<h1[ >]/g), url).toHaveLength(1)
	}
	expect(titles.size).toBe(urls.length)
	expect(descriptions.size).toBe(urls.length)
})

test('Метрика считает каждый переход один раз и не передаёт код результата при запуске и просмотре', async ({ page }) => {
	test.skip(SITE_URL.includes('//preview.'))
	await prepare(page)
	await page.goto('/tests?utm_source=check')
	await page.locator('main a[href="/tests/stress-level"]').first().click()
	await page.waitForURL('**/tests/stress-level')
	const hits = () => page.evaluate(() =>
		(window.ym as unknown as { a: unknown[][] }).a.filter(row => row[1] === 'hit').map(row => row[2])
	)
	await expect.poll(hits).toEqual(['/tests?utm_source=check', '/tests/stress-level'].map(path => new URL(path, page.url()).href))
	const result = new URL('/tests/stress-level/result', page.url()).href
	const referrer = new URL('/tests/temperament/result', page.url()).href
	await page.goto(result + '/a' + '2'.repeat(25), { referer: referrer + '/a' + '3'.repeat(20) })
	await expect.poll(hits).toEqual([result])
	const calls = await page.evaluate(() => (window.ym as unknown as { a: unknown[][] }).a)
	expect(calls.find(row => row[1] === 'init')?.[2]).toMatchObject({ defer: true, url: result, referrer })
	expect(calls.find(row => row[1] === 'hit')?.[3]).toMatchObject({ referer: referrer })
})
