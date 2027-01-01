'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { AuthPanel } from '@/components/gooseui/auth-panel'
import { HeroPattern } from '@/components/global/HeroPattern'
import { QuizCard } from '@/components/quiz/QuizCard'
import { checkLogin, entryKey, loadRows, useHistory } from '@/lib/account/history'
import { groupByQuiz, passedQuizzes, pickNext } from '@/lib/account/overview'
import type { HistoryRow } from '@/lib/account/types'
import type { QuizCard as TestCard } from '@/lib/quiz/catalog'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { readProgress } from '@/lib/quiz/progress'
import { QUIZ_ICONS } from '@/lib/quiz/quiz-icons'
import { AccountCard } from './AccountCard'
import { HistoryCard, type Summaries } from './HistoryCard'
import { LoginForm } from './LoginForm'
import { PassedProgress, type Section } from './PassedProgress'

interface Props {
	cards: TestCard[]
	sections: Section[]
	/** Похожие тесты по слагу, из них собираем «Что пройти дальше» */
	related: Record<string, string[]>
	starters: string[]
}

const H2 = 'text-2xl sm:text-3xl'

export function AccountView(props: Props) {
	const { account } = useHistory()
	const [access, setAccess] = useState<'checking' | 'guest' | 'unavailable' | 'verified'>('checking')
	const [initial, setInitial] = useState<HistoryRow[] | null>(null)

	useEffect(() => {
		let active = true
		const verify = () => {
			if (!active) return
			checkLogin().then(
				({ signedIn, login }) => {
					if (active) setAccess(signedIn ? 'verified' : login ? 'guest' : 'unavailable')
				},
				() => {
					if (active) setAccess('unavailable')
				}
			)
		}
		const changed = (event: StorageEvent) => {
			if (event.key !== 'sq:account' && event.key !== null) return
			setAccess('checking')
			setInitial(null)
			verify()
		}
		queueMicrotask(verify)
		window.addEventListener('storage', changed)
		return () => {
			active = false
			window.removeEventListener('storage', changed)
		}
	}, [])

	if (access === 'checking') {
		return (
			<p role='status' className='text-muted-foreground'>
				Проверяем вход…
			</p>
		)
	}
	if (access === 'verified' && account !== null) {
		return (
			<>
				<h1 className='mb-6 text-4xl sm:mb-8 sm:text-5xl'>Личный кабинет</h1>
				<AccountHistory {...props} account={account} initial={initial} />
			</>
		)
	}
	const unavailable = access === 'unavailable'
	return (
		<div className='grid min-h-[60svh] items-center py-4 sm:py-10'>
			<AuthPanel
				className='ym-hide-content [&_[data-slot=auth-visual]]:border-r'
				heading='h1'
				title={unavailable ? 'Вход временно недоступен' : 'Вход и регистрация'}
				description={
					unavailable
						? 'Попробуйте позже. Тесты и разборы по ссылке доступны без входа.'
						: 'Войдите по коду из письма, чтобы открыть историю тестов и скачать отчёты в PDF.'
				}
				visual={
					<div className='relative isolate grid size-full place-items-center'>
						<HeroPattern />
						<Image
							src='/images/spiral-still.webp'
							alt=''
							width={540}
							height={640}
							unoptimized
							className='absolute top-0 h-auto w-[86%] max-w-[22rem]'
						/>
					</div>
				}
				footer={
					!unavailable &&
					'При первом входе создадим кабинет и перенесём в него результаты из этого браузера.'
				}
			>
				{unavailable ? (
					<Button className='h-12' onClick={() => window.location.reload()}>
						Попробовать снова
					</Button>
				) : (
					<LoginForm
						onSignIn={rows => {
							setInitial(rows)
							setAccess('verified')
						}}
					/>
				)}
			</AuthPanel>
		</div>
	)
}

function AccountHistory({
	cards,
	sections,
	related,
	starters,
	account,
	initial
}: Props & { account: string; initial: HistoryRow[] | null }) {
	const { entries } = useHistory()
	const [summaries, setSummaries] = useState<Summaries>(() => new Map(initial?.map(row => [entryKey(row), row.summary])))
	const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(initial ? 'ready' : 'loading')

	useEffect(() => {
		if (initial) return
		let active = true
		queueMicrotask(() => {
			if (!active) return
			loadRows().then(
				rows => {
					if (!active) return
					setSummaries(new Map(rows.map(row => [entryKey(row), row.summary])))
					setStatus('ready')
				},
				() => {
					if (active) setStatus('failed')
				}
			)
		})
		return () => {
			active = false
		}
	}, [initial])

	const bySlug = useMemo(() => new Map(cards.map(card => [card.slug, card])), [cards])
	const known = entries.filter(e => bySlug.has(e.quiz))
	const groups = groupByQuiz(known)
	const unfinished = cards.flatMap(card => {
		const saved = readProgress(card.slug, card.questions)
		return saved ? [{ card, answered: saved.answers.filter(a => a !== null).length }] : []
	})
	const next = pickNext(
		// Начатый тест советовать незачем, он уже в «Можно продолжить»
		[...known, ...unfinished.map(({ card }) => ({ quiz: card.slug, code: '', at: null }))],
		related,
		starters
	).flatMap(slug => bySlug.get(slug) ?? [])

	// На телефоне блоки идут подряд, на широком экране прогресс и вход стоят колонкой справа.
	// ym-hide-content: в записи Вебвизора вместо почты и результатов случайные буквы. Атрибуты он не скрывает
	return (
		<div className='ym-hide-content grid items-start gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]'>
			<div className='space-y-10'>
				{status === 'loading' && !groups.length && (
					<div className='h-56 animate-pulse rounded-3xl bg-muted motion-reduce:animate-none' aria-hidden='true' />
				)}

				{status === 'failed' && !groups.length && <p role='alert'>Историю не удалось загрузить. Обновите страницу</p>}

				{unfinished.length > 0 && (
					<section aria-labelledby='unfinished-title'>
						<h2 id='unfinished-title' className={H2}>
							Можно продолжить
						</h2>
						<ul className='mt-4 space-y-3'>
							{unfinished.map(({ card, answered }) => {
								const { icon, color } = CATEGORY_UI[card.category]
								const Icon = QUIZ_ICONS[card.slug] ?? icon
								return (
									<li key={card.slug} className='flex flex-wrap items-center gap-4 rounded-3xl border bg-card p-4 sm:p-5'>
										<span
											className='grid size-12 shrink-0 place-items-center rounded-2xl border border-neutral-950 text-neutral-950'
											style={{ backgroundColor: color }}
										>
											<Icon className='size-6' aria-hidden='true' />
										</span>
										<div className='min-w-40 flex-1'>
											<p className='font-heading leading-snug font-bold'>{card.title}</p>
											<p className='mt-0.5 text-sm text-muted-foreground'>
												Отвечено {answered} из {card.questions}
											</p>
										</div>
										<Button asChild className='h-11 px-5 font-semibold max-sm:w-full'>
											<Link href={`/tests/${card.slug}`} prefetch={false}>
												Продолжить
												<ArrowRight aria-hidden='true' />
											</Link>
										</Button>
									</li>
								)
							})}
						</ul>
					</section>
				)}

				{groups.length > 0 && (
					<section aria-labelledby='history-title'>
						<h2 id='history-title' className={H2}>
							Пройденные тесты
						</h2>
						{status === 'failed' && (
							<p role='alert' className='mt-3 text-sm text-muted-foreground'>
								Итоги не загрузились, проверьте интернет. Разбор по кнопке откроется, как только появится связь
							</p>
						)}
						<div className='mt-4 grid items-start gap-4 md:grid-cols-2'>
							{groups.map(({ quiz, attempts }) => (
								<HistoryCard key={quiz} card={bySlug.get(quiz)!} attempts={attempts} summaries={summaries} loading={status === 'loading'} />
							))}
						</div>
					</section>
				)}

				{status === 'ready' && groups.length === 0 && unfinished.length === 0 && (
					<section className='rounded-3xl border bg-card p-6 sm:p-10' aria-labelledby='empty-title'>
						<h2 id='empty-title' className={H2}>
							Здесь появятся ваши результаты
						</h2>
						<p className='mt-3 max-w-xl leading-relaxed text-muted-foreground'>
							Пройдите любой тест. Итог и дата каждой попытки сохранятся здесь
						</p>
						<Button asChild className='mt-6 h-12 px-6 text-base font-semibold'>
							<Link href='/tests'>
								Выбрать тест
								<ArrowRight className='size-5' aria-hidden='true' />
							</Link>
						</Button>
					</section>
				)}
			</div>

			<aside className='space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1' aria-label='Прогресс и вход'>
				<PassedProgress sections={sections} passed={passedQuizzes(entries)} />
				<section className='rounded-3xl border bg-card p-5 sm:p-6' aria-labelledby='account-title'>
					<h2 id='account-title' className='text-xl'>
						Вы вошли
					</h2>
					<AccountCard account={account} />
				</section>
			</aside>

			{next.length > 0 && (
				<section aria-labelledby='next-title'>
					<h2 id='next-title' className={H2}>
						{groups.length > 0 ? 'Что пройти дальше' : 'С чего начать'}
					</h2>
					<div className='mt-4 grid gap-4 sm:grid-cols-2'>
						{next.map(card => (
							<QuizCard key={card.slug} quiz={card} />
						))}
					</div>
				</section>
			)}
		</div>
	)
}
