import { IS_PREVIEW } from '@/lib/site'
import type { Attempt } from './attempt'

function channel(): Attempt['source'] {
	const params = new URLSearchParams(location.search)
	const medium = params.get('utm_medium')?.toLowerCase()
	if (params.has('yclid') || params.has('gclid') || /^(cpc|ppc|paid|display)$/.test(medium ?? '')) return 'paid'
	const ref = document.referrer && new URL(document.referrer)
	const host = params.get('utm_source')?.toLowerCase() || (ref && ref.hostname)
	if (!host) return 'direct'
	if (ref && host === location.hostname) return 'internal'
	if (/(^|\.)(yandex|ya)(\.|$)/.test(host)) return 'yandex'
	if (/(^|\.)google(\.|$)/.test(host)) return 'google'
	if (/(^|\.)(bing|duckduckgo|search\.mail)(\.|$)/.test(host)) return 'other-search'
	if (/(^|\.)(vk|telegram|t\.me|ok|youtube)(\.|$)/.test(host)) return 'social'
	return 'referral'
}

// До перехода на GooseUI выбор хранился простой строкой.
function cookieChoice() {
	const raw = localStorage.getItem('cookieConsent')
	if (!raw || raw === 'accepted' || raw === 'declined') return raw
	return JSON.parse(raw)?.status
}

// Разные случайные номера для разных тестов. Нет связи с аккаунтом и Метрикой.
function participant(slug: string): string | null {
	try {
		if (cookieChoice() !== 'accepted') return null
		const key = 'sq:participant:' + slug
		const saved = localStorage.getItem(key)
		if (saved && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(saved)) return saved
		const id = crypto.randomUUID()
		localStorage.setItem(key, id)
		return id
	} catch { return null }
}

function enabled() {
	if (IS_PREVIEW || navigator.webdriver || !globalThis.crypto?.randomUUID) return false
	try { return cookieChoice() !== 'declined' } catch { return false }
}

export function openAttempt(slug: string): Attempt | undefined {
	if (!enabled()) return
	return {
		id: crypto.randomUUID(), participant: participant(slug),
		source: channel(), device: innerWidth < 640 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop',
		revision: 0, question: 0, answered: 0, changes: 0, resumes: 0, backs: 0, restarted: false
	}
}

export function advanceAttempt(slug: string, previous: Attempt | undefined, patch: Partial<Attempt>, finishing = false) {
	if (!previous || !enabled()) return
	const attempt = { ...previous, ...patch, participant: participant(slug), revision: previous.revision + 1 }
	// Финал отправляется только вместе с кодом. Остальные снимки не содержат ответов.
	if (!finishing) {
		void fetch('/api/quiz-progress', {
			method: 'POST', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ quiz: slug, attempt }), keepalive: true,
			credentials: 'omit', referrerPolicy: 'no-referrer'
		}).catch(() => undefined)
	}
	return attempt
}
