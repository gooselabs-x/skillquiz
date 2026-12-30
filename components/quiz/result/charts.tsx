import type { GaugeData, ScaleChartData } from '@/lib/quiz/blocks'
import { gaugeStyles } from '@/lib/quiz/gauge'
import { reviewAnchor } from '@/lib/quiz/result-navigation'
import { cn } from '@/lib/utils'

export function Gauge({ data }: { data: GaugeData }) {
	const fills = gaugeStyles(data.segments).map(({ color, striped }) => ({
		backgroundColor: `rgb(${color.join(' ')})`,
		backgroundImage: striped
			? 'repeating-linear-gradient(135deg, transparent 0 .30rem, #121212 .30rem .36rem)'
			: undefined
	}))
	return (
		<div>
			<div className='relative pt-9'>
				<div className='absolute top-0 -translate-x-1/2 rounded-lg bg-foreground px-2 py-1 text-xs font-bold whitespace-nowrap text-background'
					style={{ left: `clamp(2.5rem, ${data.percent}%, calc(100% - 2.5rem))` }}>
					{data.valueLabel}
				</div>
				<div className='flex h-5 overflow-hidden rounded-full border bg-card' aria-hidden='true'>
					{data.segments.map((s, i) => (
						<div key={s.label} className='h-full border-r-[#121212] not-last:border-r'
							style={{ width: `${s.to - s.from}%`, ...fills[i] }} />
					))}
				</div>
				<div className='absolute top-[1.85rem] h-7 w-1.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card'
					style={{ left: `${data.percent}%` }} aria-hidden='true' />
			</div>
			<div className='mt-2 flex justify-between gap-2 text-xs text-muted-foreground'>
				<span>{data.lowLabel}</span><span className='text-right'>{data.highLabel}</span>
			</div>
			<ul className='mt-4 space-y-1.5 text-sm'>
				{data.segments.map((s, i) => (
					<li key={s.label} aria-current={s.active || undefined}
						className={cn('flex items-center gap-2', s.active ? 'font-bold' : 'text-muted-foreground')}>
						<span className='size-3.5 shrink-0 rounded-full border border-[#121212]' style={fills[i]} aria-hidden='true' />
						<span>{s.label}</span>
						{data.scoreLabel && <span className='ml-auto shrink-0 text-xs tabular-nums'>от {s.from}%</span>}
					</li>
				))}
			</ul>
			{data.scoreLabel && <p className='mt-3 text-sm text-muted-foreground'>Ваш результат — {data.scoreLabel}</p>}
		</div>
	)
}

export function Bars({ items }: { items: ScaleChartData['items'] }) {
	return (
		<ul className='space-y-4'>
			{items.map(item => (
				<li key={item.id}>
					<div className='flex items-baseline justify-between gap-3 text-sm'>
						{item.reviewId ? (
							<a href={`#${reviewAnchor(item.reviewId)}`}
								className='cursor-pointer font-semibold text-ink underline underline-offset-4 hover:decoration-2'>
								{item.label}<span aria-hidden='true'> ↓</span>
							</a>
						) : <span className='font-medium'>{item.label}</span>}
						<span className='shrink-0 text-muted-foreground tabular-nums'>
							{item.percent}%{item.level && ` · ${item.level}`}
						</span>
					</div>
					<div className='mt-1.5 h-4 overflow-hidden rounded-full border bg-card'>
						{item.percent > 0 && <div className='h-full border-r bg-primary' style={{ width: `${item.percent}%` }} />}
					</div>
				</li>
			))}
		</ul>
	)
}

/** Подпись вершины радара: длинные названия переносим на две строки */
export function splitLabel(label: string): string[] {
	if (label.length <= 12) return [label]
	if (!label.includes(' ')) {
		// Одно длинное слово: перенос после гласной ближе к середине
		const mid = label.length / 2
		let cut = -1
		for (let i = 3; i < label.length - 3; i++) {
			if (/[аеёиоуыэюяaeiou]/i.test(label[i - 1]) && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i
		}
		// Й, Л, М, Н, Р перед другой согласной оставляем на первой строке: «благодар-ность», а не «благода-рность»
		if (cut > 0) cut += label.slice(cut, -3).match(/^[йлмнр][ьъ]?(?=[бвгджзйклмнпрстфхцчшщ])/i)?.[0].length ?? 0
		return cut > 0 ? [`${label.slice(0, cut)}-`, label.slice(cut)] : [label]
	}
	const words = label.split(' ')
	let best = [label]
	let bestLen = Infinity
	for (let i = 1; i < words.length; i++) {
		const a = words.slice(0, i).join(' ')
		const b = words.slice(i).join(' ')
		const len = Math.max(a.length, b.length)
		if (len < bestLen) {
			bestLen = len
			best = [a, b]
		}
	}
	return best
}

/** Радар для 5+ шкал. Подписи снаружи, проценты под подписью */
export function Radar({ items, selectedId }: { items: ScaleChartData['items']; selectedId?: string }) {
	const r = 92
	const padY = selectedId ? 30 : 52
	const n = items.length
	// Поле сбоку по самой длинной подписи: иначе «Чревоугодие» обрезается краем картинки.
	// Буква полужирного шрифта 14px занимает не больше 9.5 единиц
	const padX = selectedId ? 24 : Math.max(
		100,
		...items.map((it, i) => {
			const side = Math.abs(Math.cos((Math.PI * 2 * i) / n - Math.PI / 2)) * r * 1.14
			if (side < 8) return 0
			return Math.ceil(side + Math.max(...splitLabel(it.label).map(l => l.length)) * 9.5 - r)
		})
	)
	const c = { x: r + padX, y: r + padY }
	const point = (i: number, v: number) => {
		const a = (Math.PI * 2 * i) / n - Math.PI / 2
		return [c.x + Math.cos(a) * r * v, c.y + Math.sin(a) * r * v] as const
	}
	const rings = [0.25, 0.5, 0.75, 1]
	const poly = items.map((it, i) => point(i, it.percent / 100).join(',')).join(' ')
	return (
		<svg
			viewBox={`0 0 ${2 * (r + padX)} ${2 * (r + padY)}`}
			className='mx-auto w-full max-w-md'
			role='img'
			aria-label={selectedId ? items.map(x => `${x.label} — ${x.percent}%`).join(', ') : 'Диаграмма шкал'}
		>
			{rings.map(k => (
				<polygon
					key={k}
					points={items.map((_, i) => point(i, k).join(',')).join(' ')}
					fill='none'
					className='stroke-foreground/20'
					strokeWidth='1'
				/>
			))}
			{items.map((_, i) => {
				const [x, y] = point(i, 1)
				const active = selectedId === items[i].id
				return <line key={i} x1={c.x} y1={c.y} x2={x} y2={y}
					className={active ? 'stroke-foreground' : 'stroke-foreground/20'}
					strokeWidth={active ? 1.5 : 1} strokeDasharray={active ? '3 2' : undefined} />
			})}
			<polygon points={poly} className='fill-primary/60 stroke-foreground' strokeWidth='2.5' strokeLinejoin='round' />
			{items.map((it, i) => {
				const [x, y] = point(i, it.percent / 100)
				return <circle key={it.id} cx={x} cy={y} r='4' className='fill-foreground' />
			})}
			{items.map((it, i) => {
				const [x, y] = point(i, selectedId ? 1.18 : 1.14)
				if (selectedId) {
					const active = it.id === selectedId
					const [cx, cy] = point(i, it.percent / 100)
					return (
						<g key={it.id}>
							{active && <circle cx={cx} cy={cy} r='6' className='fill-primary stroke-foreground' strokeWidth='2.5' />}
							<circle cx={x} cy={y} r='10' strokeWidth='1.25'
								className={active ? 'fill-primary stroke-foreground' : 'fill-muted stroke-foreground/20'} />
							<text x={x} y={y} dy='0.35em' fontSize='11' fontWeight='700' textAnchor='middle'
								className={active ? 'fill-primary-foreground' : 'fill-foreground'}>{i + 1}</text>
						</g>
					)
				}
				const anchor = Math.abs(x - c.x) < 8 ? 'middle' : x > c.x ? 'start' : 'end'
				const lines = splitLabel(it.label)
				const top = y < c.y - 8
				const startY = top ? y - lines.length * 15 : y + 4
				return (
					<text key={it.id} x={x} y={startY} textAnchor={anchor} className='fill-foreground text-[0.875rem] font-semibold'>
						{lines.map((l, k) => (
							<tspan key={k} x={x} dy={k === 0 ? 0 : 15}>
								{l}
							</tspan>
						))}
						<tspan x={x} dy='15' className='fill-foreground font-bold'>
							{it.percent}%
						</tspan>
					</text>
				)
			})}
		</svg>
	)
}
