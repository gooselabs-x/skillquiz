import { afterEach, describe, expect, it, vi } from 'vitest'
import { advanceAttempt, openAttempt } from '@/lib/analytics/quiz-client'

function browser(consent?: string) {
	const entries = new Map<string, string>()
	if (consent) entries.set('cookieConsent', consent)
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => entries.get(key),
		setItem: (key: string, value: string) => entries.set(key, value)
	})
	vi.stubGlobal('innerWidth', 390)
	vi.stubGlobal('navigator', { webdriver: false })
	vi.stubGlobal('document', { referrer: 'https://yandex.ru/search/?text=private' })
	vi.stubGlobal('location', { search: '?utm_term=private', hostname: 'skillquiz.ru' })
	const send = vi.fn().mockResolvedValue({})
	vi.stubGlobal('fetch', send)
	return send
}

describe('События теста', () => {
	afterEach(() => vi.unstubAllGlobals())

	it('разделяет попытки и тесты, передаёт только категорию источника', () => {
		const send = browser('accepted')
		const a = openAttempt('stress-level')!
		const b = openAttempt('stress-level')!
		expect(a.id).not.toBe(b.id)
		expect(a.participant).toBeTruthy()
		expect(a.participant).toBe(b.participant)
		expect(a.participant).not.toBe(openAttempt('iq')?.participant)
		const started = advanceAttempt('stress-level', a, { question: 1 })
		const end = advanceAttempt('stress-level', started, { question: 2, answered: 1 }, true)
		expect(end).toMatchObject({ id: a.id, answered: 1, revision: 2, device: 'mobile', source: 'yandex' })
		expect(send).toHaveBeenCalledTimes(1)
		expect(send.mock.calls[0][1].body).not.toMatch(/private|answers|code|referrer/)
		expect(send.mock.calls[0][1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' })
	})

	it('учитывает согласие и отказ, сохранённые баннером GooseUI', () => {
		const choice = (status: string) => JSON.stringify({ status, categories: {}, timestamp: Date.now() })
		const send = browser(choice('accepted'))
		const a = openAttempt('iq')!
		expect(a.participant).toBeTruthy()
		localStorage.setItem('cookieConsent', choice('declined'))
		expect(advanceAttempt('iq', a, { question: 1 })).toBeUndefined()
		expect(send).not.toHaveBeenCalled()
	})

	it('без согласия нет постоянного номера, отказ останавливает отправку', () => {
		const send = browser()
		const a = openAttempt('iq')!
		expect(a.participant).toBeNull()
		localStorage.setItem('cookieConsent', 'declined')
		expect(advanceAttempt('iq', a, { question: 1 })).toBeUndefined()
		expect(send).not.toHaveBeenCalled()
	})
})
