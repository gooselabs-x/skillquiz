import { useEffect, useRef, useState } from 'react'
import { SpringIcon } from '@/components/quiz/result/SpringIcon'
import { loopPose } from './poses'
import { createRoot } from 'react-dom/client'
import {
	ChevronLeft,
	ChevronRight,
	Minus,
	Plus,
	Play,
	Pause,
	RotateCcw,
	Move3d,
	Check
} from 'lucide-react'
import { Label } from '@/components/gooseui/label'
import { Button } from '@/components/gooseui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import { Slider } from '@/components/gooseui/slider'
import { Textarea } from '@/components/gooseui/textarea'
import { CopyButton } from '@/components/gooseui/copy-button'
import { createScene, type Model, type View } from './scene'

type Item = Model & {
	id: string
	sheet: string
	thumbnail: string
	background: string
}
const items: Item[] = JSON.parse(
	document.getElementById('models')!.textContent!
)
const names = [
	'Молния',
	'Стрелка',
	'Мишень',
	'Медаль',
	'Сердце',
	'Мозг',
	'Щит',
	'Диалог',
	'Лампочка',
	'Пазл',
	'Часы',
	'Лупа',
	'Росток',
	'Диаграмма',
	'Компас',
	'Флаг'
]
const styles = [
	'Белый с обводкой',
	'Без обводки',
	'Тёмные детали',
	'Графит',
	'Голубой акцент'
]
const positions: [string, number, number][] = [
	['Спереди', 0, 0],
	['¾', -46, 14],
	['Сбоку', -90, 0],
	['Сзади', 180, 0]
]
const initial: View = { yaw: 0, pitch: 0, zoom: 1, depth: 100, style: 0 }
const clampZoom = (x: number) => Math.max(0.5, Math.min(x, 2.6))
const wrap = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180
const number = (i: number) => String(i + 1).padStart(2, '0')
const key = 'skillquiz.icon-3d.notes.v1'
type Notes = Record<string, { comment: string; view: View }>
function readNotes(): Notes {
	try {
		return JSON.parse(localStorage.getItem(key) || '{}') ?? {}
	} catch {
		return {}
	}
}

function Viewer() {
	const [index, select] = useState(
		items.findIndex(item => item.id === 'target')
	)
	const [loop, setLoop] = useState(
		() => !matchMedia('(prefers-reduced-motion: reduce)').matches
	)
	const [view, change] = useState(initial)
	const [playing, play] = useState(false)
	const [notes, save] = useState<Notes>(readNotes)
	const [error, fail] = useState('')
	const [copyError, setCopyError] = useState(false)
	const canvas = useRef<HTMLCanvasElement>(null)
	const renderer = useRef<ReturnType<typeof createScene> | null>(null)
	const live = useRef(view)
	const points = useRef(new Map<number, [number, number]>())
	const model = items[index]
	const preset = positions.find(
		([, y, x]) =>
			Math.abs(wrap(y - view.yaw)) < 0.01 &&
			Math.abs(wrap(x - view.pitch)) < 0.01
	)
	const move = (patch: Partial<View>) => {
		setLoop(false)
		play(false)
		change(prev => ({ ...prev, ...patch }))
	}
	function step(dir: number) {
		select((index + dir + names.length) % names.length)
	}

	useEffect(() => {
		const node = canvas.current!
		let scene: ReturnType<typeof createScene>
		try {
			scene = createScene(node)
		} catch (e) {
			fail(String(e))
			return
		}
		renderer.current = scene
		const observer = new ResizeObserver(() => {
			const ratio = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1))
			node.width = Math.max(1, Math.round(node.clientWidth * ratio))
			node.height = Math.max(1, Math.round(node.clientHeight * ratio))
			scene.draw(live.current)
		})
		observer.observe(node)
		function wheel(e: WheelEvent) {
			e.preventDefault()
			change(old => ({
				...old,
				zoom: clampZoom(old.zoom * Math.exp(-e.deltaY * 0.0018))
			}))
		}
		node.addEventListener('wheel', wheel, { passive: false })
		return () => {
			observer.disconnect()
			node.removeEventListener('wheel', wheel)
			scene.dispose()
			renderer.current = null
		}
	}, [])
	useEffect(() => {
		const scene = renderer.current
		if (scene)
			scene
				.load(model)
				.then(() => scene.draw(live.current))
				.catch(e => fail(String(e)))
	}, [model])
	useEffect(() => {
		live.current = view
		renderer.current?.draw(view)
	}, [view])
	useEffect(() => {
		if (!playing) return
		let last = performance.now(),
			frame = 0
		function tick(now: number) {
			const d = Math.min(60, now - last)
			change(v => ({ ...v, yaw: wrap(v.yaw + d * 0.036) }))
			last = now
			frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(frame)
	}, [playing])

	useEffect(() => {
		if (!loop || playing) return
		let raf = 0
		const start = performance.now()
		const tick = (now: number) => {
			const offset = loopPose(model.id, index, (now - start) / 5000)
			const v = live.current
			renderer.current?.draw({
				...v,
				lift: offset.lift,
				yaw: v.yaw + offset.yaw,
				pitch: v.pitch + offset.pitch
			})
			raf = requestAnimationFrame(tick)
		}
		raf = requestAnimationFrame(tick)
		return () => {
			cancelAnimationFrame(raf)
			renderer.current?.draw(live.current)
		}
	}, [loop, index, model, playing])

	function updateNote(comment: string) {
		setLoop(false)
		play(false)
		const next = { ...notes }
		if (comment) next[index] = { comment, view }
		else delete next[index]
		save(next)
		setCopyError(false)
		try {
			localStorage.setItem(key, JSON.stringify(next))
		} catch {
			/* The embedded preview can disable storage. */
		}
	}
	const report = names
		.flatMap((name, i) => {
			const note = notes[i]
			if (!note) return []
			const v = note.view
			return [
				`${number(i)}. ${name} · ${styles[v.style]}, глубина ${v.depth}%, поворот ${Math.round(v.yaw)}°, наклон ${Math.round(v.pitch)}°\n${note.comment}`
			]
		})
		.join('\n\n')
	function distance() {
		const [[x, y], [a, b]] = points.current.values()
		return Math.hypot(x - a, y - b)
	}
	function drag(e: React.PointerEvent<HTMLCanvasElement>) {
		const pt = points.current.get(e.pointerId)
		if (!pt) return
		const pinch = points.current.size === 2
		const before = pinch ? distance() : 0
		points.current.set(e.pointerId, [e.clientX, e.clientY])
		if (pinch) {
			const ratio = distance() / Math.max(1, before)
			change(v => ({ ...v, zoom: clampZoom(v.zoom * ratio) }))
		} else {
			const dx = e.clientX - pt[0],
				dy = e.clientY - pt[1]
			change(v => ({
				...v,
				yaw: wrap(v.yaw + dx * 0.6),
				pitch: wrap(v.pitch + dy * 0.6)
			}))
		}
	}
	function keyboard(e: React.KeyboardEvent<HTMLCanvasElement>) {
		const step = e.shiftKey ? 1 : 10
		const angle: Record<string, Partial<View>> = {
			ArrowUp: { pitch: wrap(view.pitch - step) },
			ArrowDown: { pitch: wrap(view.pitch + step) },
			ArrowLeft: { yaw: wrap(view.yaw - step) },
			ArrowRight: { yaw: wrap(view.yaw + step) },
			Home: initial,
			'+': { zoom: clampZoom(view.zoom + 0.15) },
			'-': { zoom: clampZoom(view.zoom - 0.15) }
		}
		if (angle[e.key]) {
			e.preventDefault()
			move(angle[e.key])
		}
	}
	const playName = playing ? 'Остановить вращение' : 'Вращать автоматически'
	return (
		<main>
			<div className='workspace'>
				<div className='stage' style={{ backgroundColor: model.background }}>
					<header>
						<div>
							<small>{number(index)} / 16</small>
							<h1>{names[index]}</h1>
						</div>
						<div className='tools'>
							<Button
								className='spring-demo'
								onClick={() => {
									play(false)
									setLoop(!loop)
								}}
							>
								{loop ? (
									<>
										<Pause /> Пауза
									</>
								) : (
									<>
										<Play /> Анимация
									</>
								)}
							</Button>
							<Button aria-label='Предыдущая иконка' onClick={() => step(-1)}>
								<ChevronLeft />
							</Button>
							<Button aria-label='Следующая иконка' onClick={() => step(1)}>
								<ChevronRight />
							</Button>
						</div>
					</header>
					<div className='model'>
						<canvas
							ref={canvas}
							tabIndex={0}
							role='application'
							aria-label={
								names[index] + ' в 3D. Вращайте перетаскиванием или стрелками.'
							}
							onPointerDown={e => {
								if (e.button !== 0) return
								play(false)
								setLoop(false)
								e.currentTarget.setPointerCapture(e.pointerId)
								points.current.set(e.pointerId, [e.clientX, e.clientY])
							}}
							onPointerMove={drag}
							onLostPointerCapture={e => points.current.delete(e.pointerId)}
							onDoubleClick={() => move(initial)}
							onKeyDown={keyboard}
						/>
						{error && <p role='alert'>{error}</p>}
						<div className='tools zoom'>
							<Button
								disabled={view.zoom <= 0.5}
								aria-label='Уменьшить'
								onClick={() => move({ zoom: clampZoom(view.zoom - 0.2) })}
							>
								<Minus />
							</Button>
							<Button
								aria-label='Сбросить вид и глубину'
								title='Сбросить вид и глубину'
								onClick={() => move({ ...initial, style: view.style })}
							>
								<RotateCcw />
							</Button>
							<Button
								disabled={view.zoom >= 2.6}
								aria-label='Увеличить'
								onClick={() => move({ zoom: clampZoom(view.zoom + 0.2) })}
							>
								<Plus />
							</Button>
						</div>
					</div>
					<div className='hint'>
						<Move3d />
						Перетащите модель, чтобы повернуть
					</div>
					<div className='angles'>
						<ToggleGroup
							type='single'
							variant='ghost'
							value={preset?.[0] ?? ''}
							aria-label='Ракурс'
							onValueChange={name => {
								const [, yaw, pitch] = positions.find(p => p[0] === name)!
								move({ yaw, pitch })
							}}
						>
							{positions.map(([name]) => (
								<ToggleGroupItem key={name} value={name}>
									{name}
								</ToggleGroupItem>
							))}
						</ToggleGroup>
						<Button
							aria-pressed={playing}
							aria-label={playName}
							title={playName}
							onClick={() => {
								setLoop(false)
								play(!playing)
							}}
						>
							{playing ? <Pause /> : <Play />}
						</Button>
					</div>
				</div>
				<aside>
					<ToggleGroup
						type='single'
						variant='ghost'
						spacing={2}
						className='icons'
						aria-label='Иконки'
						value={String(index)}
						onValueChange={n => select(Number(n))}
					>
						{items.map(({ thumbnail, sheet, background }, i) => (
							<ToggleGroupItem
								key={names[i]}
								value={String(i)}
								title={names[i]}
								aria-label={names[i]}
							>
								<span className='tile' style={{ backgroundColor: background }}>
									<SpringIcon sheet={sheet}>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img src={thumbnail} alt='' />
									</SpringIcon>
								</span>
								{notes[i] && <i />}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					<div className='finish'>
						<div className='line'>
							<b>Стиль</b>
							<span>{styles[view.style]}</span>
						</div>
						<ToggleGroup
							type='single'
							variant='ghost'
							spacing={2}
							className='swatches'
							value={String(view.style)}
							aria-label='Стиль'
							onValueChange={n => change(v => ({ ...v, style: Number(n) }))}
						>
							{styles.map((name, i) => (
								<ToggleGroupItem
									key={name}
									value={String(i)}
									title={name}
									aria-label={name}
								>
									<span className={'sample fill' + i}>
										{view.style === i && <Check />}
									</span>
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
					<div>
						<div className='line'>
							<b>Глубина</b>
							<span>{view.depth}%</span>
						</div>
						<Slider
							label='Глубина'
							min={60}
							max={200}
							step={5}
							value={view.depth}
							showValue={false}
							onValueChange={depth => change(v => ({ ...v, depth }))}
						/>
					</div>
				</aside>
			</div>
			<footer>
				<div className='line'>
					<Label htmlFor='comment'>Комментарий · {names[index]}</Label>
					<CopyButton
						value={report}
						disabled={!report}
						variant='label'
						labels={{ copy: 'Скопировать все', copied: 'Скопировано' }}
						onCopyError={() => setCopyError(true)}
						onCopy={() => setCopyError(false)}
					/>
				</div>
				<Textarea
					id='comment'
					rows={2}
					placeholder='Что исправить в этой модели?'
					value={notes[index]?.comment ?? ''}
					onChange={e => updateNote(e.target.value)}
				/>
				{copyError && (
					<Textarea
						aria-label='Скопируйте замечания вручную'
						readOnly
						value={report}
						onFocus={e => e.target.select()}
					/>
				)}
			</footer>
		</main>
	)
}
createRoot(document.getElementById('app')!).render(<Viewer />)
