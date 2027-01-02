import { Avatar, AvatarFallback, AvatarImage } from '@/components/gooseui/avatar'
import type { Profile } from '@/lib/account/types'
import { cn } from '@/lib/utils'

export function ProfileAvatar({
	profile,
	className,
	preview
}: {
	profile: Pick<Profile, 'avatar' | 'photoVersion' | 'cover'>
	className: string
	preview?: string
}) {
	const src =
		profile.avatar === 'photo'
			? (preview ?? `/api/account/avatar?v=${profile.photoVersion}`)
			: `/images/figures/${profile.avatar}-still.webp`
	return (
		<Avatar
			hoverEffect={false}
			className={cn('border border-neutral-950', className)}
			style={{ backgroundColor: profile.cover }}
		>
			{profile.avatar === 'photo' && <AvatarFallback className='bg-transparent text-black'>SQ</AvatarFallback>}
			<AvatarImage alt='' src={src} />
		</Avatar>
	)
}
