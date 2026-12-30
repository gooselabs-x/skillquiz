'use client'

import { useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import type { ScaleChartData } from '@/lib/quiz/blocks'
import { Radar } from './charts'
import styles from './ScaleExplorer.module.css'

export function ScaleExplorer({ data }: { data: ScaleChartData }) {
	const [selected, setSelected] = useState(data.focusId ?? data.items[0].id)
	return (
		<div className='@container'>
			<p className='text-pretty text-sm text-muted-foreground print:hidden'>
				В центре диаграммы 0%, на краю 100%. Выберите шкалу, чтобы прочитать разбор
			</p>
			<div className='my-4 grid items-center gap-4 @xl:grid-cols-[4fr_5fr] @xl:gap-8 print:hidden'>
				<div className='mx-auto w-full max-w-52 @xl:max-w-80'>
					<Radar items={data.items} selectedId={selected} />
				</div>
				<ToggleGroup type='single' value={selected} onValueChange={setSelected}
					aria-label='Шкала для разбора' variant='ghost' spacing={1} className={styles.group}>
					{data.items.map((item, i) => (
						<ToggleGroupItem key={item.id} value={item.id} className={styles.row}>
							<span className={styles.number} aria-hidden='true'>{i + 1}</span>
							<span className='min-w-0 wrap-anywhere'>{item.label}</span>
							<span className='font-bold tabular-nums'>{item.percent}%</span>
							<span className={styles.track} aria-hidden='true'>
								<span style={{ width: `${item.percent}%` }} />
							</span>
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
			<div aria-live='polite' aria-atomic='true'>
				{data.items.map(item => (
					<div key={item.id} data-active={selected === item.id} className={styles.detail}>
						<div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
							<h3 className='wrap-anywhere text-lg font-bold'>{item.label}</h3>
							<span className='text-sm font-semibold'>{item.level} · {item.percent}%</span>
						</div>
						<p className='mt-2 leading-relaxed'>{item.detail?.text} {item.detail?.note}</p>
						{item.detail?.tip && <p className='mt-2 leading-relaxed'>{item.detail.tip}</p>}
					</div>
				))}
			</div>
		</div>
	)
}
