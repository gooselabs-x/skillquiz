import React from 'react'
import { readFileSync, writeFileSync } from 'node:fs'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import { getQuiz } from '../lib/quiz/catalog'
import { CATEGORY_UI, PAPER } from '../lib/quiz/category-ui'
import { getAllPosts } from '../lib/api'
import markdownToHtml from '../lib/helpers/markdownToHtml'

const font = readFileSync('public/fonts/Onest-Bold.ttf')
const ink = '#181716'

async function save(
	path: string,
	width: number,
	height: number,
	child: React.ReactNode
) {
	const source = new ImageResponse(
		<div
			style={{
				width,
				height,
				display: 'flex',
				flexDirection: 'column',
				color: ink,
				background: PAPER,
				fontFamily: 'Onest'
			}}
		>
			{child}
		</div>,
		{ width, height, fonts: [{ name: 'Onest', data: font, weight: 700 }] }
	)
	const data = await sharp(await source.arrayBuffer())
		.webp({ quality: 90 })
		.toBuffer()
	writeFileSync('public' + path, data)
}

async function generate() {
	for (const post of getAllPosts()) {
		const path = '/images/blog/' + post.slug + '-steps.webp'
		const graphic = markdownToHtml(post.content).images.find(
			i => i.url === path
		)
		if (!graphic) continue
		const steps = graphic.alt.split(' → ')
		if (steps.length !== 3 || steps.some(s => s.length > 36))
			throw Error(post.slug)
		const color = CATEGORY_UI[getQuiz(post.tests[0])!.category].color
		await save(
			path,
			1200,
			600,
			<div
				style={{
					display: 'flex',
					flexDirection: 'column',
					padding: '2.5rem 3.25rem',
					height: '100%',
					justifyContent: 'space-between'
				}}
			>
				{steps.map((step, i) => (
					<div
						key={step}
						style={{
							display: 'flex',
							alignItems: 'center',
							height: 152,
							borderBottom: i < 2 ? '0.125rem solid #c2bdb6' : 'none',
							fontSize: step.length > 30 ? 43 : 48,
							paddingLeft: 24
						}}
					>
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								background: color,
								border: '0.25rem solid ' + ink,
								borderRadius: 52,
								height: 100,
								width: 100,
								marginRight: 30
							}}
						>
							{i + 1}
						</div>
						{step}
					</div>
				))}
			</div>
		)
	}
}
void generate()
