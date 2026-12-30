import { checkLogin } from '@/lib/account/history'

export async function downloadResultPdf(quiz: string, code: string, durationSec?: number) {
	const { signedIn, login } = await checkLogin()
	if (!signedIn) return login ? 'login' : 'unavailable'

	const response = await fetch('/api/account/pdf', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ quiz, code, durationSec }),
		cache: 'no-store'
	})
	if (response.status === 401) return 'login'
	if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Не удалось скачать PDF')
	const href = URL.createObjectURL(await response.blob())
	const link = document.createElement('a')
	link.href = href
	link.download = `skillquiz-${quiz}.pdf`
	link.click()
	setTimeout(() => URL.revokeObjectURL(href), 60_000)
	return 'downloaded'
}
