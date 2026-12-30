'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Eye } from 'lucide-react'
import { toast } from 'sonner'
import { Rating } from '@/components/gooseui/rating'
import { pluralizeRu } from '@/lib/utils/pluralize'
import styles from './ArticleStats.module.css'

type Stats = { views: number; rating: number; ratingCount: number }
type Change = { action: 'view' } | { action: 'rate'; value: number; voteId: string }
const compact = new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 })

async function requestStats(postId: string, change?: Change): Promise<Stats> {
	const endpoint = '/api/blog-stats'
	const response = change
		? await fetch(endpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ postId, ...change })
			})
		: await fetch(endpoint + '?postId=' + encodeURIComponent(postId))
	if (!response.ok) throw new Error(String(response.status))
	return response.json()
}

// При закрытом localStorage помним выбор хотя бы до перезагрузки страницы.
const memory = new Map<string, string>()
function read(key: string) {
	try { return localStorage.getItem(key) ?? memory.get(key) } catch { return memory.get(key) }
}
function remember(key: string, value: string) {
	memory.set(key, value)
	try { localStorage.setItem(key, value) } catch { /* приватный режим */ }
}

// Одновременное открытие двух вкладок и повторный запуск эффекта в StrictMode.
async function exclusive<T>(key: string, task: () => Promise<T>) {
	return navigator.locks ? navigator.locks.request(key, task) : task()
}

function load(postId: string) {
	const key = 'sq:blog:view:' + postId
	return exclusive(key, async () => {
		const today = new Date().toISOString().slice(0, 10)
		if (navigator.webdriver || read(key) === today) return requestStats(postId)
		const result = await requestStats(postId, { action: 'view' })
		remember(key, today)
		return result
	})
}

// Стрелки перемещают фокус. Окончательный выбор только по Enter или пробелу.
function navigate(event: KeyboardEvent<HTMLDivElement>) {
	const target = event.target
	if (!(target instanceof HTMLInputElement)) return
	if (event.key === 'Enter') {
		event.preventDefault()
		if (!event.repeat) target.click()
		return
	}
	const options = Array.from(event.currentTarget.querySelectorAll('input'))
	const index = options.indexOf(target)
	const last = options.length - 1
	const next: Record<string, number> = {
		ArrowLeft: index ? index - 1 : last,
		ArrowUp: index ? index - 1 : last,
		ArrowRight: index === last ? 0 : index + 1,
		ArrowDown: index === last ? 0 : index + 1,
		Home: 0,
		End: last
	}
	if (Object.hasOwn(next, event.key)) {
		event.preventDefault()
		options[next[event.key]].focus()
	}
}

export function ArticleStats({ postId }: { postId: string }) {
	const [stats, setStats] = useState<Stats | null>(null)
	const [voted, setVoted] = useState(false)
	const [pending, setPending] = useState<number | null>(null)
	const [preview, setPreview] = useState<number | null>(null)
	const stars = useRef<HTMLDivElement>(null)
	const voteKey = 'sq:blog:vote:' + postId

	useEffect(() => {
		let active = true
		function open() {
			if (document.visibilityState !== 'visible') return
			document.removeEventListener('visibilitychange', open)
			load(postId).then(result => {
				if (!active) return
				setVoted(read(voteKey) === 'done')
				setStats(result)
			}).catch(() => { /* Статья доступна и без счётчика */ })
		}
		document.addEventListener('visibilitychange', open)
		open()
		return () => {
			active = false
			document.removeEventListener('visibilitychange', open)
		}
	}, [postId, voteKey])

	async function vote(value: number | null) {
		if (!value || voted || pending) return
		setPending(value)
		setPreview(null)
		const star = stars.current?.children[value - 1]
		const feedback = !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
			star?.animate?.(
				{ transform: ['scale(1)', 'scale(1.14)', 'scale(0.98)', 'scale(1)'] },
				{ duration: 340, easing: 'ease-out' }
			).finished.catch(() => {})
		try {
			const save = exclusive(voteKey, async () => {
				const saved = read(voteKey)
				if (saved === 'done') return requestStats(postId)
				const voteId = saved ?? crypto.randomUUID()
				remember(voteKey, voteId)
				const updated = await requestStats(postId, { action: 'rate', value, voteId })
				remember(voteKey, 'done')
				return updated
			})
			// Быстрый ответ сервера не должен обрывать анимацию выбора.
			const [result] = await Promise.all([save, feedback])
			setStats(result)
			setVoted(true)
		} catch (error) {
			toast.error(error instanceof Error && error.message === '429'
				? 'Слишком много оценок. Попробуйте позже'
				: 'Не удалось сохранить оценку. Попробуйте ещё раз')
		} finally {
			setPending(null)
		}
	}

	if (!stats) return <div aria-hidden className='h-7 w-64 max-w-full' />
	const { views, rating, ratingCount } = stats
	const average = rating.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
	const votes = ratingCount + ' ' + pluralizeRu(ratingCount, ['оценка', 'оценки', 'оценок'])
	const viewsLabel = views.toLocaleString('ru-RU') + ' ' + pluralizeRu(views, ['просмотр', 'просмотра', 'просмотров'])
	return (
		<div className='flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums' data-testid='article-stats'>
			{views > 0 && (
				<span className='inline-flex items-center gap-1.5' title={viewsLabel}>
					<Eye className='size-4' aria-hidden />
					<span aria-hidden>{compact.format(views)}</span>
					<span className='sr-only'>{viewsLabel}</span>
				</span>
			)}
			<div className='inline-flex items-center gap-2 whitespace-nowrap'>
				<div className={styles.stars} aria-busy={pending !== null} data-preview={preview !== null || undefined}>
					<Rating readOnly ref={stars} value={pending ?? preview ?? rating} className={styles.average}
						labels={{ summary: () => ratingCount ? `Средняя оценка ${average} из 5` : 'Пока нет оценок' }} />
					{!voted && (
						<Rating
							className={styles.vote}
							value={null}
							onKeyDown={navigate}
							onValueChange={vote}
							onPointerOver={event => {
								if (event.pointerType === 'touch' || !(event.target instanceof Element)) return
								const input = event.target.closest('label')?.control
								if (input instanceof HTMLInputElement) setPreview(Number(input.value))
							}}
							onPointerLeave={() => setPreview(null)}
							onFocus={event => {
								const input = event.target
								if (input instanceof HTMLInputElement && input.matches(':focus-visible')) setPreview(Number(input.value))
							}}
							onBlur={() => setPreview(null)}
							labels={{ group: 'Оценка статьи', item: n => `Оценить на ${n} из 5` }} />
					)}
				</div>
				<span className={styles.score} aria-live='polite' title={ratingCount ? votes : undefined}>
					{ratingCount ? (
						<>
							<span aria-hidden><b className='text-foreground'>{average}</b> · {compact.format(ratingCount)}</span>
							<span className='sr-only'>{votes}, средняя оценка {average} из 5</span>
						</>
					) : 'Оцените'}
				</span>
			</div>
		</div>
	)
}
