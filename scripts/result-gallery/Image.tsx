import type { ComponentProps } from 'react'

export default function Image({ src, alt, width, height, className }: ComponentProps<'img'>) {
	// eslint-disable-next-line @next/next/no-img-element
	return <img className={className} src={src} alt={alt} width={width} height={height} />
}
