/** Одинаковый радиус и шаг во всей матрице, без округления границ отдельных ячеек. */
export function ComparisonDots({
	value,
	total = 100
}: {
	value: number
	total?: number
}) {
	function plot(columns: number, className: string) {
		const rows = Math.ceil(total / columns)
		return (
			<svg
				className={className}
				style={{ width: `round(down, 100%, ${columns / 16}rem)` }}
				viewBox={`0 0 ${columns * 16} ${rows * 16}`}
				fill='none'
				stroke='currentColor'
				strokeWidth='1.1'
			>
				{Array.from({ length: total }, (_, i) => (
					<circle
						key={i}
						cx={(i % columns) * 16 + 8}
						cy={Math.floor(i / columns) * 16 + 8}
						r='5.95'
						className={i < value ? 'fill-primary' : undefined}
					/>
				))}
			</svg>
		)
	}
	return (
		<div aria-hidden='true' className='compare-matrix @container/dots w-full'>
			{plot(total === 100 ? 10 : 6, 'mx-auto w-full @min-[15rem]/dots:hidden')}
			{plot(
				total === 100 ? 20 : 15,
				'mx-auto hidden w-full @min-[15rem]/dots:block'
			)}
		</div>
	)
}
