import { NextRequest, NextResponse } from 'next/server'
import { currentAccount, fail, guarded } from '@/lib/account/http'
import { getDb } from '@/lib/db'

export async function GET(request: NextRequest) {
	return guarded(request, async () => {
		const id = await currentAccount(request)
		if (!id) return fail('Войдите в кабинет ещё раз', 401)
		const db = await getDb()
		const { rows } = await db.query<{ photo: Buffer }>(
			'SELECT photo FROM account_profiles WHERE account_id = $1 AND photo_version::text = $2',
			[id, request.nextUrl.searchParams.get('v')]
		)
		if (!rows[0]?.photo) return fail('Фотография не найдена', 404)
		return new NextResponse(new Uint8Array(rows[0].photo), {
			headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' }
		})
	})
}
