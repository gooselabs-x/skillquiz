import { getDb } from '@/lib/db'
import type { Profile, ProfileChange } from './types'

const fields = 'name, bio, avatar, cover, photo_version AS "photoVersion", saved'

export async function readProfile(id: string): Promise<Profile | undefined> {
	const db = await getDb()
	const { rows } = await db.query<Profile>(`SELECT ${fields} FROM account_profiles WHERE account_id = $1`, [id])
	return rows[0]
}

export async function saveProfile(id: string, change: ProfileChange, photo?: Buffer) {
	const db = await getDb()
	// Не перезаписываем закладки при редактировании профиля в другой вкладке.
	if ('quiz' in change) {
		const { rows } = await db.query<Profile>(
			`INSERT INTO account_profiles (account_id, saved)
			 VALUES ($1, CASE WHEN $3 THEN ARRAY[$2::text] ELSE '{}'::text[] END)
			 ON CONFLICT (account_id) DO UPDATE SET saved =
			 CASE WHEN NOT $3 THEN array_remove(account_profiles.saved, $2)
			      WHEN $2 = ANY(account_profiles.saved) THEN account_profiles.saved
			      ELSE array_append(account_profiles.saved, $2) END
			 RETURNING ${fields}`,
			[id, change.quiz, change.saved]
		)
		return rows[0]
	}
	const { rows } = await db.query<Profile>(
		`INSERT INTO account_profiles AS p (account_id, name, bio, avatar, cover, photo, photo_version)
		 VALUES ($1,$2,$3,$4,$5,$6,CASE WHEN $6::bytea IS NOT NULL THEN gen_random_uuid() END)
		 ON CONFLICT (account_id) DO UPDATE SET
		 name = EXCLUDED.name, bio = EXCLUDED.bio, avatar = EXCLUDED.avatar, cover = EXCLUDED.cover,
		 photo = CASE WHEN $4 = 'photo' THEN COALESCE(EXCLUDED.photo, p.photo) END,
		 photo_version = CASE WHEN $4 = 'photo' THEN COALESCE(EXCLUDED.photo_version, p.photo_version) END
		 RETURNING ${fields}`,
		[id, change.name, change.bio, change.avatar, change.cover, photo]
	)
	return rows[0]
}
