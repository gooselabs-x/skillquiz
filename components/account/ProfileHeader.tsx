import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Camera, Check, Pencil } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Card } from '@/components/gooseui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/gooseui/dialog'
import { Form } from '@/components/gooseui/form'
import { Input } from '@/components/gooseui/input'
import { Label } from '@/components/gooseui/label'
import { Textarea } from '@/components/gooseui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import { updateProfile } from '@/lib/account/history'
import { AVATARS, COVERS, type Profile } from '@/lib/account/types'
import { ProfileAvatar } from './ProfileAvatar'
import styles from './profile.module.css'

async function cropPhoto(file: File) {
	if (file.size > 10 * 1024 * 1024) throw new Error('Выберите фото до 10 МБ')
	if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type)) throw new Error('Неизвестный формат')
	const bitmap = await createImageBitmap(file)
	try {
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = 320
		const size = Math.min(bitmap.width, bitmap.height)
		const ctx = canvas.getContext('2d')!
		ctx.fillStyle = '#fff'
		ctx.fillRect(0, 0, 320, 320)
		ctx.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 320, 320)
		return canvas.toDataURL('image/jpeg', 0.88)
	} finally {
		bitmap.close()
	}
}

function ProfileEditor({ profile, close }: { profile: Profile; close: () => void }) {
	const [draft, setDraft] = useState(profile)
	const [photo, setPhoto] = useState<string>()
	const [preview, setPreview] = useState('')
	// В атрибуты разметки не должен попадать сам файл.
	useEffect(
		() => () => {
			if (preview) URL.revokeObjectURL(preview)
		},
		[preview]
	)
	const [error, setError] = useState('')
	const [busy, setBusy] = useState(false)
	const fileRef = useRef<HTMLInputElement>(null)
	// Вебвизор маскирует текст, но не значения HTML-атрибутов.
	const nameRef = useRef<HTMLInputElement>(null)
	useEffect(() => {
		if (nameRef.current) nameRef.current.value = profile.name
	}, [profile.name])
	async function upload(file: File) {
		setBusy(true)
		setError('')
		try {
			const image = await cropPhoto(file)
			setPhoto(image.split(',')[1])
			setPreview(URL.createObjectURL(file))
			setDraft(current => ({ ...current, avatar: 'photo' }))
		} catch {
			setError('Выберите изображение JPEG, PNG или WebP до 10 МБ')
		} finally {
			setBusy(false)
		}
	}
	async function save() {
		setBusy(true)
		setError('')
		const { name, bio, avatar, cover } = draft
		try {
			await updateProfile({
				name,
				bio,
				avatar,
				cover,
				photo: avatar === 'photo' ? photo : undefined
			})
			close()
		} catch (e) {
			setError((e as Error).message)
		} finally {
			setBusy(false)
		}
	}
	return (
		<Form
			className='gap-4'
			onSubmit={event => {
				event.preventDefault()
				if (!busy) void save()
			}}
		>
			<DialogTitle>Изменить профиль</DialogTitle>
			<DialogDescription>Профиль виден только вам. Имя и описание можно оставить пустыми.</DialogDescription>
			<fieldset disabled={busy} className='min-w-0 space-y-4'>
				<ToggleGroup
					type='single'
					value={draft.avatar}
					onValueChange={avatar => setDraft({ ...draft, avatar: avatar as Profile['avatar'] })}
					aria-label='Аватар'
					spacing={2}
					className='w-full flex-wrap bg-transparent p-0'
				>
					{[...AVATARS, ...(preview || draft.photoVersion ? ['photo' as const] : [])].map((avatar, i) => (
						<ToggleGroupItem
							key={avatar}
							value={avatar}
							size='icon'
							aria-label={['Звезда', 'Виток', 'Цветок', 'Узел', 'Трилистник', 'Фото'][i]}
							className='size-11 rounded-full has-[:checked]:ring-2 has-[:checked]:ring-foreground has-[:checked]:ring-offset-2'
						>
							<ProfileAvatar profile={{ ...draft, avatar }} preview={preview} className='size-11' />
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				<Input
					type='file'
					ref={fileRef}
					hidden
					className='hidden'
					accept='image/jpeg,image/png,image/webp'
					aria-label='Файл аватара'
					onChange={event => {
						const file = event.target.files?.[0]
						event.target.value = ''
						if (file) void upload(file)
					}}
				/>
				<Button type='button' variant='outline' onClick={() => fileRef.current?.click()} className='h-11'>
					<Camera />
					Загрузить фото
				</Button>
				<Label className='grid gap-2'>
					Имя
					<Input
						className='h-11 ym-disable-keys'
						maxLength={36}
						placeholder='Имя или псевдоним'
						ref={nameRef}
						autoComplete='off'
						onChange={e => setDraft({ ...draft, name: e.target.value })}
					/>
				</Label>
				<Label className='grid gap-2'>
					О себе
					<Textarea
						className='ym-disable-keys'
						maxLength={96}
						defaultValue={profile.bio}
						onChange={e => setDraft({ ...draft, bio: e.target.value })}
					/>
				</Label>
				<p className='text-sm font-medium'>Цвет обложки</p>
				<ToggleGroup
					type='single'
					aria-label='Цвет обложки'
					value={draft.cover}
					onValueChange={cover => setDraft({ ...draft, cover: cover as Profile['cover'] })}
					spacing={2}
					className='w-full flex-wrap bg-transparent p-0'
				>
					{COVERS.map((color, i) => (
						<ToggleGroupItem
							key={color}
							value={color}
							size='icon'
							className='size-10 rounded-full'
							aria-label={['Жёлтый', 'Сиреневый', 'Голубой', 'Мятный', 'Розовый'][i]}
						>
							<span
								className='grid size-full place-items-center rounded-full border border-neutral-950 text-black'
								style={{ backgroundColor: color }}
							>
								{draft.cover === color && <Check />}
							</span>
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</fieldset>
			{error && (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			)}
			<Button disabled={busy} className='h-12 font-semibold' type='submit'>
				Сохранить
			</Button>
		</Form>
	)
}

export function ProfileHeader({
	profile,
	account,
	counts,
	select
}: {
	profile: Profile
	account: string
	counts: number[]
	select: (tab: string) => void
}) {
	const [open, setOpen] = useState(false)
	return (
		<Card className='gap-0 overflow-hidden rounded-3xl py-0 shadow-none'>
			<div aria-hidden='true' className={styles.cover} style={{ backgroundColor: profile.cover }}>
				{['curl', 'star', 'infinity', 'bloom', 'trefoil'].map(f => (
					<Image key={f} src={`/images/figures/${f}-still.webp`} alt='' width={360} height={360} unoptimized />
				))}
				<svg viewBox='0 0 760 140' preserveAspectRatio='none'>
					<path
						d='M142 12l5 14 14 5-14 4-5 15-5-15-14-4 14-5z M520 86l6 17 17 6-17 5-6 18-6-18-17-5 17-6z M666 18l3 9 10 3-10 3-3 10-3-10-10-3 10-3z'
						fill='#fff'
					/>
					<path
						d='M290 93l14-10m-9 22 17-2m-30-19 6-14M454 17l-3 11m14 4 9-9m-5 20 14-3M35 105l-12 12m21-6-4 17'
						fill='none'
						strokeWidth='4'
						strokeLinecap='round'
					/>
				</svg>
			</div>
			<div className='grid grid-cols-[auto_1fr] items-center gap-4 p-4 sm:grid-cols-[auto_1fr_auto] sm:gap-x-6 sm:p-6 lg:px-8'>
				<Button
					variant='ghost'
					className='relative -mt-14 size-20 self-start min-[23rem]:size-24 rounded-full p-0! ring-4 ring-card sm:row-span-2 sm:-mt-20 sm:size-32 lg:size-36'
					onClick={() => setOpen(true)}
					aria-label='Изменить аватар'
				>
					<ProfileAvatar profile={profile} className='size-full' />
					<span className='absolute right-0 bottom-0 z-10 grid size-8 place-items-center rounded-full border border-black bg-primary text-primary-foreground sm:size-10'>
						<Camera />
					</span>
				</Button>
				<div className='min-w-0 wrap-anywhere max-sm:col-span-2 max-sm:row-start-2'>
					<h1 className='text-2xl lg:text-4xl'>{profile.name || 'Личный кабинет'}</h1>
					{account && <p className='mt-1 text-sm text-muted-foreground'>{account}</p>}
					{profile.bio && <p className='mt-2 text-sm sm:text-base'>{profile.bio}</p>}
				</div>
				<Button
					variant='outline'
					onClick={() => setOpen(true)}
					className='h-11 justify-self-end max-sm:px-2 text-xs font-semibold max-sm:col-start-2 max-sm:row-start-1 sm:text-sm'
				>
					<Pencil className='max-sm:hidden' />
					Изменить профиль
				</Button>
				<div className='col-span-2 flex flex-wrap justify-around gap-x-3 sm:col-start-2 sm:justify-start sm:gap-x-6'>
					{['all', 'drafts', 'saved'].map((tab, i) => (
						<Button
							key={tab}
							variant='ghost'
							onClick={() => select(tab)}
							className='h-auto flex-col gap-0 px-0 py-1 text-xs text-muted-foreground sm:flex-row sm:items-baseline sm:gap-1.5 sm:text-sm'
						>
							<strong className='font-heading text-lg text-foreground'>{counts[i]}</strong>
							{['пройдено', 'начато', 'сохранено'][i]}
						</Button>
					))}
				</div>
			</div>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className='ym-hide-content max-h-[90svh] overflow-y-auto rounded-3xl p-4 sm:p-6'>
					{open && <ProfileEditor profile={profile} close={() => setOpen(false)} />}
				</DialogContent>
			</Dialog>
		</Card>
	)
}
