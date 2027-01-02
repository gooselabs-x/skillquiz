import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { currentAccount, fail, guarded, loginEnabled, setSession } from '@/lib/account/http'
import { deleteAccount } from '@/lib/account/store'
import { readProfile, saveProfile } from '@/lib/account/profile-store'
import { AVATARS, COVERS } from '@/lib/account/types'
import { getQuiz } from '@/lib/quiz/catalog'
import { allow } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Работает ли здесь вход и вошёл ли человек */
export async function GET(request: NextRequest) {
	return guarded(request, async () => {
		const id = await currentAccount(request)
		return NextResponse.json(
			{ login: loginEnabled(), signedIn: !!id, profile: id ? await readProfile(id) : undefined },
			{ headers: { 'Cache-Control': 'private, no-store' } }
		)
	})
}

/** Удалить кабинет вместе со всеми результатами */
export async function DELETE(request: NextRequest) {
	return guarded(request, async () => {
		const id = await currentAccount(request)
		if (!id) return fail('Войдите в кабинет ещё раз', 401)
		await deleteAccount(id)
		return setSession(NextResponse.json({ ok: true }), null)
	})
}

const changes = z.union([
	z
		.object({
			name: z.string().trim().max(36),
			bio: z.string().trim().max(96),
			avatar: z.enum([...AVATARS, 'photo']),
			cover: z.enum(COVERS),
			photo: z
				.string()
				.max(250000)
				.regex(/^[A-Za-z0-9+/]+=*$/)
				.optional()
		})
		.strict(),
	z
		.object({
			quiz: z
				.string()
				.max(100)
				.refine(slug => !!getQuiz(slug)),
			saved: z.boolean()
		})
		.strict()
])

export async function PATCH(request: NextRequest) {
	return guarded(request, async () => {
		const id = await currentAccount(request)
		if (!id) return fail('Войдите в кабинет ещё раз', 401)
		if (!allow(`profile:${id}`, 60, 60_000)) return fail('Попробуйте через минуту', 429)
		if (Number(request.headers.get('content-length')) > 260000) return fail('Слишком большое фото', 413)
		const parsed = changes.safeParse(await request.json().catch(() => null))
		if (!parsed.success) return fail('Проверьте данные профиля', 400)
		const change = parsed.data
		let photo: Buffer | undefined
		if ('avatar' in change && change.avatar === 'photo') {
			if (change.photo) {
				try {
					const { default: sharp } = await import('sharp')
					const bytes = Buffer.from(change.photo, 'base64')
					if (bytes.readUInt16BE() !== 0xffd8) return fail('Нужна фотография JPEG', 400)
					photo = await sharp(bytes, { limitInputPixels: 512 * 512 })
						.resize(320, 320)
						.jpeg()
						.toBuffer()
				} catch {
					return fail('Не удалось прочитать фото', 400)
				}
			} else if (!(await readProfile(id))?.photoVersion) return fail('Выберите фото заново', 400)
		}
		return NextResponse.json(await saveProfile(id, change, photo))
	})
}
