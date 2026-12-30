import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { AnimatedSources } from '@/components/global/AnimatedSources'

const icons: { color: string; still: string; webp?: string; avif: string }[] =
	JSON.parse(document.getElementById('icons')!.textContent!)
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

function Animation() {
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
	const [playing, play] = useState(!reduced)
	return (
		<main>
			<header>
				<h1>Иконки для результатов</h1>
				<Button onClick={() => play(value => !value)}>
					{playing ? (
						<>
							<Pause />
							Пауза
						</>
					) : (
						<>
							<Play />
							Запустить
						</>
					)}
				</Button>
			</header>
			<div className='grid'>
				{icons.map(({ still, webp, avif, color }, i) => (
					<div
						key={names[i]}
						title={names[i]}
						style={{ backgroundColor: color }}
					>
						<picture>
							{playing && webp && !reduced && (
								<AnimatedSources
									still={still}
									avif={{ large: avif }}
									webp={{ large: webp }}
								/>
							)}
							<img src={playing ? (webp ?? avif) : still} alt={names[i]} />
						</picture>
					</div>
				))}
			</div>
		</main>
	)
}
createRoot(document.getElementById('app')!).render(<Animation />)
