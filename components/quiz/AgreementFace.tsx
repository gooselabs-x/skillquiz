export function AgreementFace({
	index,
	className
}: {
	index: number
	className?: string
}) {
	return (
		<svg
			className={className}
			viewBox='0 0 48 48'
			fill='none'
			stroke='#171514'
			strokeWidth='2.3'
			strokeLinecap='round'
			aria-hidden='true'
		>
			<circle
				cx='24'
				cy='24'
				r='21.5'
				fill={['#ffad9d', '#ffcb99', '#ffe48c', '#cfe9a3', '#91e5c4'][index]}
			/>
			{index === 4 ? (
				<path d='M13 21q3-6 6 0m10 0q3-6 6 0' />
			) : (
				<path strokeWidth='3.7' d='M16 19v2m16-2v2' />
			)}
			{index === 0 && <path d='m12 14 6-2m12 0 6 2' />}
			<path
				d={
					[
						'M15 34q9-12 18 0',
						'M16 32q8-6 16 0',
						'M17 30h14',
						'M15 28q9 10 18 0',
						'M14 27c1 13 19 13 20 0Z'
					][index]
				}
				fill={index === 4 ? 'white' : 'none'}
			/>
		</svg>
	)
}
