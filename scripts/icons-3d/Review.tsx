import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'

const styles = [
	['white', 'Белый с обводкой'],
	['soft', 'Без обводки'],
	['ink', 'Тёмные детали'],
	['dark', 'Графит'],
	['sky', 'Голубой акцент']
]
const titles = [
	'Сильные стороны', 'Зоны роста', 'Цель', 'Достижение',
	'Чувства', 'Мышление', 'Устойчивость', 'Общение',
	'Идея', 'Логика', 'Время', 'Анализ',
	'Развитие', 'Показатели', 'Ориентиры', 'Финиш'
]
const { images, colors } = JSON.parse(document.getElementById('assets')!.textContent!) as {
	images: Record<string, string[]>
	colors: string[]
}

function Review() {
	const [selected, setSelected] = useState('white')
	const [previous, showPrevious] = useState(false)
	const current = images[previous ? 'before' : selected]
	const number = styles.findIndex(([id]) => id === selected)
	return <main>
		<header>
			<h1 aria-live='polite'>{previous ? 'Исходный набор' : (number + 1) + '. ' + styles[number][1]}</h1>
			<ToggleGroup type='single' variant='ghost' className='compare' aria-label='Геометрия'
				value={previous ? 'before' : 'new'} onValueChange={v => showPrevious(v === 'before')}>
				<ToggleGroupItem value='before'>Было</ToggleGroupItem>
				<ToggleGroupItem value='new'>Стало</ToggleGroupItem>
			</ToggleGroup>
		</header>
		<ToggleGroup type='single' variant='ghost' className='choices' spacing={2} aria-label='Оформление'
			value={previous ? '' : selected} onValueChange={id => { setSelected(id); showPrevious(false) }}>
			{styles.map(([id, name], i) => <ToggleGroupItem key={id} value={id} title={name} aria-label={`${i+1}. ${name}`}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img src={images[id][2]} alt='' />
				<b>{i+1}</b>
			</ToggleGroupItem>)}
		</ToggleGroup>
		<div className='examples'>
			{['Вы заметили проблему и решили проверить себя, а это первый шаг',
			  'Чтобы снизить нагрузку, делегируйте часть дел или перенесите их на потом'].map((s, i) => (
				<section key={s} style={{ backgroundColor: colors[i] }}>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img src={current[i]} alt=''/>
					<h2>{titles[i]}</h2>
					<p>{s}</p>
				</section>
			))}
		</div>
		<div className='grid'>
			{titles.map((title,i) => <div key={title} title={title} style={{ backgroundColor: colors[i] }}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img src={current[i]} alt={title}/>
			</div>)}
		</div>
	</main>
}
createRoot(document.getElementById('app')!).render(<Review/>)
