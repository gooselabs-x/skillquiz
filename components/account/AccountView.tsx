'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Bookmark, ChartNoAxesColumn, Clock3, Grid2X2 } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/gooseui/tabs'
import { Badge } from '@/components/gooseui/badge'
import { Progress } from '@/components/gooseui/progress'
import { ProfileHeader } from './ProfileHeader'
import { AuthPanel } from '@/components/gooseui/auth-panel'
import { HeroPattern } from '@/components/global/HeroPattern'
import { QuizCard } from '@/components/quiz/QuizCard'
import { checkLogin, entryKey, loadRows, useHistory } from '@/lib/account/history'
import { groupByQuiz, passedQuizzes, pickNext } from '@/lib/account/overview'
import { DEFAULT_PROFILE, type HistoryRow } from '@/lib/account/types'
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
		return <AccountHistory {...props} account={account} initial={initial} />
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
				footer={!unavailable && 'При первом входе создадим кабинет и перенесём в него результаты из этого браузера.'}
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
	const { entries, profile = DEFAULT_PROFILE } = useHistory()
	const [tab, setTab] = useState('all')
	const [summaries, setSummaries] = useState<Summaries>(
		() => new Map(initial?.map(row => [entryKey(row), row.summary]))
	)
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

	const saved = groups.filter(group => profile.saved.includes(group.quiz))
	const visible = tab === 'saved' ? saved : groups
	const progress = <PassedProgress sections={sections} passed={passedQuizzes(known)} />
	const drafts = (
		<section aria-labelledby='unfinished-title'>
			<h2 id='unfinished-title' className='flex items-center gap-2 text-xl'>
				Продолжить <Badge>{unfinished.length}</Badge>
			</h2>
			{!unfinished.length && <p className='mt-3 text-muted-foreground'>У вас нет начатых тестов.</p>}
			<ul className='mt-4 space-y-3'>
				{unfinished.map(({ card, answered }) => {
					const { icon, color } = CATEGORY_UI[card.category]
					const Icon = QUIZ_ICONS[card.slug] ?? icon
					return (
						<li key={card.slug}>
							<Link
								href={`/tests/${card.slug}`}
								prefetch={false}
								className='flex cursor-pointer items-center gap-3 rounded-3xl border bg-card p-4 hover:bg-muted'
							>
								<span
									className='grid size-11 shrink-0 place-items-center rounded-2xl border border-neutral-950 text-neutral-950'
									style={{ backgroundColor: color }}
								>
									<Icon className='size-5' aria-hidden='true' />
								</span>
								<div className='min-w-0 flex-1'>
									<span className='sr-only'>Продолжить </span>
									<p className='font-heading text-sm leading-snug font-bold'>{card.title}</p>
									<p className='my-1 text-xs text-muted-foreground'>
										Отвечено {answered} из {card.questions}
									</p>
									<Progress
										value={answered}
										max={card.questions}
										aria-hidden='true'
										className='h-2 border bg-background'
										indicatorClassName='bg-[var(--fill)]'
										style={{ '--fill': color } as React.CSSProperties}
									/>
								</div>
								<ArrowRight className='size-4 shrink-0' aria-hidden='true' />
							</Link>
						</li>
					)
				})}
			</ul>
		</section>
	)
	return (
		<div className='ym-hide-content space-y-6'>
			<ProfileHeader
				account={account}
				profile={profile}
				counts={[groups.length, unfinished.length, saved.length]}
				select={value => {
					setTab(value)
					const strip = document.getElementById('profile-tabs')
					strip?.scrollIntoView({ block: 'start' })
					strip
						?.querySelector(`input[value="${value}"]`)
						?.closest('label')
						?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
				}}
			/>
			<div className='grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]'>
				<Tabs value={tab} onValueChange={setTab}>
					<div id='profile-tabs' className='-mx-1 scroll-mt-20 overflow-x-auto p-1'>
						<div className='min-w-max'>
							<TabsList aria-label='Раздел профиля' variant='underline'>
								<TabsTrigger value='all'>
									<Grid2X2 className='max-sm:hidden' aria-hidden='true' />
									<span className='max-sm:hidden'>Результаты</span>
									<span className='sm:hidden'>Итоги</span>
								</TabsTrigger>
								<TabsTrigger value='drafts'>
									<Clock3 className='max-sm:hidden' aria-hidden='true' />
									Начатые
								</TabsTrigger>
								<TabsTrigger value='saved'>
									<Bookmark aria-hidden='true' />
									<span className='max-sm:sr-only'>Сохранённые</span>
								</TabsTrigger>
								<TabsTrigger value='stats'>
									<ChartNoAxesColumn className='min-[22.5rem]:max-sm:hidden' aria-hidden='true' />
									<span className='max-[22.5rem]:sr-only'>Прогресс</span>
								</TabsTrigger>
							</TabsList>
						</div>
					</div>
					{tab === 'drafts' ? (
						drafts
					) : tab === 'stats' ? (
						progress
					) : (
						<>
							{status === 'loading' && !groups.length && (
								<div
									className='h-56 animate-pulse rounded-3xl bg-muted motion-reduce:animate-none'
									aria-hidden='true'
								/>
							)}

							{status === 'failed' && !groups.length && (
								<p role='alert'>Историю не удалось загрузить. Обновите страницу</p>
							)}

							{tab === 'saved' && !saved.length && status === 'ready' && (
								<p className='text-muted-foreground'>
									Нажмите на закладку в карточке результата, чтобы сохранить его здесь.
								</p>
							)}
							{visible.length > 0 && (
								<section aria-labelledby='history-title'>
									<h2 id='history-title' className='sr-only'>
										{tab === 'saved' ? 'Сохранённые тесты' : 'Пройденные тесты'}
									</h2>
									{status === 'failed' && (
										<p role='alert' className='mt-3 text-sm text-muted-foreground'>
											Итоги не загрузились, проверьте интернет. Разбор по кнопке откроется, как только появится связь
										</p>
									)}
									<div className='grid items-start gap-4 md:grid-cols-2'>
										{visible.map(({ quiz, attempts }) => (
											<HistoryCard
												key={quiz}
												saved={profile.saved.includes(quiz)}
												card={bySlug.get(quiz)!}
												attempts={attempts}
												summaries={summaries}
												loading={status === 'loading'}
											/>
										))}
									</div>
								</section>
							)}

							{tab === 'all' && status === 'ready' && groups.length === 0 && (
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
						</>
					)}
				</Tabs>
				<aside className='space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1' aria-label='Прогресс и вход'>
					{tab !== 'drafts' && unfinished.length > 0 && drafts}
					{tab !== 'stats' && progress}
					<section className='rounded-3xl border bg-card p-5 sm:p-6' aria-labelledby='account-title'>
						<h2 id='account-title' className='text-xl'>
							Вы вошли
						</h2>
						<AccountCard account={account} />
					</section>
				</aside>

				{tab === 'all' && next.length > 0 && (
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
		</div>
	)
}
