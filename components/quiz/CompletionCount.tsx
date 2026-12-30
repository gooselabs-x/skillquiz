'use client'

import { useSyncExternalStore } from 'react'
import { Users } from 'lucide-react'
import { pluralizeRu } from '@/lib/utils/pluralize'
import { cn } from '@/lib/utils'

type Counts = Record<string, { total: number; people: number; tracked: number }>
let counts: Counts | undefined
let expires = 0
let loading = false
const listeners = new Set<() => void>()

// Один запрос на весь каталог, включая карточки, которые появились после фильтрации.
function load() {
	if (loading || Date.now() < expires) return
	loading = true
	fetch('/api/quiz-counts', { credentials: 'omit', referrerPolicy: 'no-referrer' })
		.then(response => response.ok ? response.json() : null)
		.then(data => {
			if (!data) return
			counts = data
			expires = Date.now() + 60_000
			for (const notify of listeners) notify()
		})
		.catch(() => undefined)
		.finally(() => { loading = false })
}

function subscribe(notify: () => void) {
	listeners.add(notify)
	load()
	return () => { listeners.delete(notify) }
}

export function CompletionCount({ slug, className, detailed = false }: {
	slug: string
	className?: string
	detailed?: boolean
}) {
	const data = useSyncExternalStore(subscribe, () => counts?.[slug], () => undefined)
	if (!data?.total) return null
	const { total, people, tracked } = data
	const completions = total.toLocaleString('ru-RU') + ' ' + pluralizeRu(total, ['прохождение', 'прохождения', 'прохождений'])
	const participants = people.toLocaleString('ru-RU') + ' ' + pluralizeRu(people, ['человек', 'человека', 'человек'])
	const verb = pluralizeRu(people, ['Прошёл', 'Прошли', 'Прошли'])
	const label = !people ? completions : detailed ? `${verb} ${participants}` : participants
	const note = people
		? `Повторные прохождения в одном браузере считаем за одного участника. Всего ${completions}.` +
			(tracked < total ? ' Часть прохождений без идентификатора браузера.' : '')
		: 'Включая повторные попытки'
	return (
		<span className={cn('inline-flex items-center gap-1 normal-case tracking-normal tabular-nums', className)}
			title={note} data-testid='completion-count'>
			<Users className='size-[1.12em] shrink-0' aria-hidden />
			<span>{label}
				{detailed && people > 0 && tracked < total && <span> · всего {completions}</span>}
			</span>
		</span>
	)
}
