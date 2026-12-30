import { useState, useRef, useEffect, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, Check, ChevronLeft, ChevronRight, Monitor, PencilLine, Smartphone, X } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { CopyButton } from '@/components/gooseui/copy-button'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import { Textarea } from '@/components/gooseui/textarea'
import { ResultBlocks } from '@/components/quiz/result/ResultBlocks'
import { ResultActions } from '@/components/quiz/result/ResultActions'
import { ResultStats } from '@/components/quiz/result/Comparison'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { QUIZ_ICONS } from '@/lib/quiz/quiz-icons'
import { resultSections } from '@/lib/quiz/result-navigation'
import type { Sample } from './build'
import './gallery.css'
import { ResultHero } from '@/components/quiz/result/ResultHero'
import { ComparisonPreview, ComparisonControls } from './ComparisonPreview'

declare global {
	interface Window {
		gallery: { samples: Sample[]; images: Record<string, string>; embed: boolean; logo: string; css: string; pdfs: Record<string, string> }
	}
}
const { samples, embed, logo, css } = window.gallery
for (const { art, categoryArt } of samples) {
	for (const files of [categoryArt, art.strengths, art.growth, art.recommendations, art.notice]) {
		if (!files) continue
		for (const key of ['still', 'webp', 'avif'] as const) {
			files[key] = window.gallery.images[files[key]]
		}
	}
}
const storageKey = 'skillquiz.gallery.v1'
type Review = { position?: string; heroLayout?: string; decision?: 'ok' | 'revise'; note?: string }
type Reviews = Record<string, Review>
const number = (i: number) => String(i + 1).padStart(2, '0')
const decision = (item?: Review) => item?.decision === 'ok' ? 'Утверждено' : item?.decision === 'revise' ? 'На доработку' : 'Без решения'

function readReviews(): Reviews {
	try {
		const value = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
		return value && typeof value === 'object' ? value : {}
	} catch { return {} }
}

function Gallery() {
	const [index, select] = useState(0)
	const [width, setWidth] = useState('wide')
	const [variant, setVariant] = useState('3')
	const [total, setTotal] = useState('18')
	const [reviews, setReviews] = useState<Reviews>(readReviews)
	const [temporary, setTemporary] = useState(false)
	const [notes, showNotes] = useState(false)
	const [summary, showSummary] = useState(false)
	const viewport = useRef<HTMLDivElement>(null)
	const sample = samples[index]
	const { slug, category, label, name, result } = sample
	const color = CATEGORY_UI[category].color
	const current = reviews[slug] ?? {}
	const blocks = result.blocks
	const approved = samples.filter(s => reviews[s.slug]?.decision === 'ok').length
	const report = samples.map((s, i) => {
		const item = reviews[s.slug]
		return `${number(i)}. ${s.name} · ${decision(item)}${item?.heroLayout ? ' · Шапка №' + item.heroLayout : ''}${item?.position ? ' · Место №' + item.position : ''}${item?.note ? '\n' + item.note : ''}`
	}).join('\n\n')
	function update(patch: Review) {
		const next = { ...reviews, [slug]: { ...current, ...patch } }
		setReviews(next)
		try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { setTemporary(true) }
	}
	function review(action: 'ok' | 'revise') {
		const next = current.decision === action ? undefined : action
		update({ decision: next, heroLayout: '2', position: next ? '2' : undefined })
		showNotes(next === 'revise')
	}
	function change(i: number) {
		select(i)
		showNotes(false)
		showSummary(false)
	}
	useEffect(() => {
		viewport.current?.scrollTo(0, 0)
	}, [index, width, summary])
	const hero = blocks.find(b => b.type === 'hero')
	const comparison = blocks.find(b => b.type === 'comparison')
	function revealComparison() {
		const panel = viewport.current
		const block = panel?.querySelector('[data-block="comparison"]')
		if (!panel || !block) return
		const { top, bottom } = block.getBoundingClientRect()
		const bounds = panel.getBoundingClientRect()
		if (top >= bounds.top + 60 && bottom <= bounds.bottom - 60) return
		block.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
	}
	const navigation = resultSections(blocks)
	const chart = blocks.findIndex(b => b.type === 'scaleChart')
	if (chart >= 0 && !navigation.some(s => s.href === '#result-scaleChart-' + chart)) {
		navigation.unshift({ href: '#result-scaleChart-' + chart, label: 'Диаграмма' })
	}
	return (
		<div className={'lab ' + (embed ? 'embed' : 'full')}>
			<aside className='choices'>
				<div className='brand'>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img src={'data:image/png;base64,' + logo} alt='' width='30' height='30' />
					<b>SkillQuiz</b><span>Результаты</span>
				</div>
				<ToggleGroup type='single' aria-label='Шаблон результата' variant='ghost' spacing={2}
					value={slug} onValueChange={value => change(samples.findIndex(s => s.slug === value))} className='menu'>
					{samples.map((s, i) => {
						const icon = CATEGORY_UI[s.category]
						const Icon = QUIZ_ICONS[s.slug] ?? icon.icon
						const status = reviews[s.slug]?.decision
						return (
							<ToggleGroupItem key={s.slug} value={s.slug} className='choice'
								aria-label={`${number(i)}. ${s.name}. ${s.label}. ${decision(reviews[s.slug])}`}>
								<span className='badge' style={{background:icon.color}}><Icon /></span>
								<span className='name'>{s.name}<small>{s.label}</small></span>
								<span className='counter'>{status === 'ok' ? <Check /> : status === 'revise' ? <PencilLine /> : number(i)}</span>
							</ToggleGroupItem>
						)
					})}
				</ToggleGroup>
				<div className='summary-link'>
					<Button variant='outline' onClick={() => showSummary(!summary)}>
						{summary ? 'К результатам' : 'Мои решения'} · {approved}/{samples.length}
					</Button>
					<small>{temporary ? 'Решения хранятся до закрытия окна.' : 'Ответы для примера. Решения сохраняются только в этом браузере.'}</small>
				</div>
			</aside>
			<div className='work'>
				<header className='toolbar' style={{ '--color-primary':color } as CSSProperties}>
					<div className='heading'>
						<span>{number(index)} / {number(samples.length - 1)}</span>
						<b>{label}</b>
					</div>
					<ToggleGroup type='single' value={width} variant='ghost' spacing={1} className='sizes'
						aria-label='Ширина результата' onValueChange={setWidth}>
						<ToggleGroupItem value='wide' title='На всю доступную ширину' aria-label='На всю ширину'><Monitor /></ToggleGroupItem>
						<ToggleGroupItem value='phone' title='Телефон' aria-label='Телефон'><Smartphone /></ToggleGroupItem>
					</ToggleGroup>
					<Button variant='outline' size='icon' aria-label='Предыдущий вариант'
						onClick={() => change((index + samples.length - 1) % samples.length)}><ChevronLeft /></Button>
					<Button variant='outline' size='icon' aria-label='Следующий вариант'
						onClick={() => change((index + 1) % samples.length)}><ChevronRight /></Button>
				</header>
				{!summary && comparison && (
					<ComparisonControls variant={variant} total={total} setVariant={setVariant} setTotal={setTotal}
						reveal={() => requestAnimationFrame(revealComparison)} color={color} />
				)}
				<div className='viewport' ref={viewport} tabIndex={0} aria-label='Просмотр результата'
					onClick={event => {
						const link = (event.target as Element).closest('a[href^="#"]')
						if (!link || !viewport.current) return
						event.preventDefault()
						const el = viewport.current.querySelector(link.getAttribute('href')!)
						if (!el) return
						viewport.current.scrollTo({
							top: viewport.current.scrollTop + el.getBoundingClientRect().top - viewport.current.getBoundingClientRect().top - 12,
							behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
						})
					}}>
					{summary ? (
						<div className='summary'>
							<h2>Мои решения</h2>
							<p>Утверждено {approved} из {samples.length}. Скопируйте список в чат, чтобы передать решения и замечания.</p>
							<CopyButton value={report} variant='label'
								labels={{copy:'Скопировать решения', copied:'Скопировано'}}
								onCopyError={() => viewport.current?.querySelector('textarea')?.select()} />
							<Textarea readOnly value={report} aria-label='Сводка решений' onFocus={e => e.currentTarget.select()} />
						</div>
					) : (
						<div className={'sheet ' + width} style={{ '--color-primary':color } as CSSProperties}>
							<ResultStats key={slug} enabled quiz={slug} code='demo' exampleDurationSec={sample.durationSec}>
								<ResultBlocks art={sample.art} slug={slug} category={category} blocks={blocks}
									hero={hero && <ResultHero data={hero.data} category={category} files={sample.categoryArt} />}
									comparison={comparison && <ComparisonPreview variant={variant} total={Number(total)}
										data={comparison.data} />}
									afterHero={
									<div className='border-t p-4 sm:px-8 sm:py-5'>
										<div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-2'>
											{!embed && <ResultActions quiz={result.quiz} code={sample.url.split('/').pop()!} quizTitle={result.title} url={sample.url} shareText={result.title} />}
											<nav className='flex flex-wrap gap-x-4' aria-label='Разделы результата'>
												{navigation.map(item => (
													<a key={item.href} href={item.href} className='inline-flex min-h-10 cursor-pointer items-center gap-1 text-sm font-semibold text-ink hover:underline'>
														{item.label}<ArrowDown className='size-3.5' />
													</a>
												))}
											</nav>
										</div>
									</div>
								} />
							</ResultStats>
							<a className='back' href='#result-hero-0'>К началу ↑</a>
						</div>
					)}
				</div>
				{!summary && <footer>
					{notes && <Textarea aria-label={'Комментарий к варианту ' + name} placeholder='Что хочется изменить?' autoFocus
						value={current.note ?? ''} onChange={e => update({note:e.target.value})} />}
					<div className='review'>
						<span className='review-name' aria-live='polite'>{name} · {decision(current)}</span>
						<Button variant='outline' className='note' title='Комментарий' aria-label='Комментарий' aria-expanded={notes} onClick={() => showNotes(!notes)}>
							{notes ? <X /> : <PencilLine />}<span>{current.note ? 'Есть заметка' : 'Комментарий'}</span>
						</Button>
						<Button variant='outline' className='revise' aria-pressed={current.decision === 'revise'}
							onClick={() => review('revise')}>
							На доработку
						</Button>
						<Button className='ok' aria-pressed={current.decision === 'ok'} onClick={() => review('ok')}>
							<Check />{current.decision === 'ok' ? 'Утверждено' : 'Утвердить'}
						</Button>
					</div>
				</footer>}
			</div>
		</div>
	)
}

const host = document.getElementById('gallery')!.attachShadow({ mode:'open' })
const style = document.createElement('style')
style.textContent = css
const mount = document.createElement('div')
host.append(style, mount)
createRoot(mount).render(<Gallery />)
