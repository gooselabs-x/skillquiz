import { useEffect, useRef, useState, type FormEvent } from 'react'
import { z } from 'zod'
import Link from 'next/link'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Checkbox } from '@/components/gooseui/checkbox'
import { Field, FieldError, FieldLabel } from '@/components/gooseui/field'
import { Form } from '@/components/gooseui/form'
import { Input } from '@/components/gooseui/input'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/gooseui/otp-input'
import { call, maskEmail, signIn } from '@/lib/account/history'
import type { HistoryRow } from '@/lib/account/types'

/** Сервер шлёт новый код не чаще раза в минуту */
const RESEND_AFTER = 60
const CODE_LENGTH = 6
const emailSchema = z.string().trim().max(254).email()
const LINK = 'cursor-pointer text-foreground underline underline-offset-2'
const BUTTON = 'h-12 w-full border text-base font-semibold'

/** Вход по почте: адрес, потом код из письма. Пароля нет */
export function LoginForm({ onSignIn }: { onSignIn: (rows: HistoryRow[]) => void }) {
	const [step, setStep] = useState<'email' | 'code'>('email')
	const [email, setEmail] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState('')
	const codeInput = useRef<HTMLInputElement>(null)
	const [wait, setWait] = useState(0)

	useEffect(() => {
		if (wait === 0) return
		const timer = setTimeout(() => setWait(wait - 1), 1000)
		return () => clearTimeout(timer)
	}, [wait])

	useEffect(() => {
		if (error && !busy) codeInput.current?.focus()
	}, [error, busy])

	async function run(task: () => Promise<void>) {
		setBusy(true)
		setError('')
		try {
			await task()
		} catch (e) {
			setError((e as Error).message)
		} finally {
			setBusy(false)
		}
	}

	const requestCode = () =>
		run(async () => {
			await call('POST', '/api/account/code', { email, agree: true })
			setStep('code')
			setWait(RESEND_AFTER)
		})

	function verifyCode(code: string) {
		if (!busy) void run(async () => onSignIn(await signIn(email, code)))
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		if (busy) return
		if (step === 'email') {
			// Письмо открывали в другом приложении, и браузер успел перезагрузить страницу
			const { submitter } = event.nativeEvent as SubmitEvent
			if (submitter?.hasAttribute('data-have-code')) {
				setError('')
				setStep('code')
			} else requestCode()
			return
		}
		verifyCode(String(new FormData(event.currentTarget).get('code')))
	}

	const problem = error && (
		<p role='alert' className='mt-3 text-sm font-medium text-destructive'>
			{error}
		</p>
	)
	const icon = busy ? (
		<Loader2 className='size-5 animate-spin' aria-hidden='true' />
	) : (
		<ArrowRight className='size-5' aria-hidden='true' />
	)

	if (step === 'code') {
		return (
			<Form key='code' onSubmit={submit} validate={field => field.value.length === CODE_LENGTH} className='gap-0'>
				<p role='status' className='text-sm leading-relaxed'>
					Код для <span className='font-semibold break-all'>{maskEmail(email)}</span> действует 10 минут. Если письма
					нет, проверьте папку «Спам»
				</p>
				<Field className='mt-4'>
					<FieldLabel htmlFor='account-code' className='font-semibold group-has-[:required]/field:after:content-none'>
						Код из письма
					</FieldLabel>
					<InputOTP
						ref={codeInput}
						autoFocus
						id='account-code'
						name='code'
						maxLength={CODE_LENGTH}
						required
						aria-describedby='account-code-error'
						status={busy ? 'pending' : error ? 'error' : 'idle'}
						onChange={() => setError('')}
						onComplete={verifyCode}
						className='cursor-pointer'
					>
						<InputOTPGroup className='pointer-events-none w-full font-heading font-bold tabular-nums'>
							{Array.from({ length: CODE_LENGTH }, (_, index) => (
								<InputOTPSlot key={index} index={index} className='flex-1' />
							))}
						</InputOTPGroup>
					</InputOTP>
					<FieldError id='account-code-error'>Нужны шесть цифр</FieldError>
				</Field>
				{problem}
				<Button type='submit' disabled={busy} className={`mt-4 ${BUTTON}`}>
					Войти
					{icon}
				</Button>
				<div className='mt-3 flex flex-wrap justify-between gap-x-3 text-sm'>
					<Button variant='link'
						type='button'
						disabled={busy || wait > 0}
						onClick={requestCode}
						className={`px-0 py-2 text-foreground disabled:text-muted-foreground ${wait > 0 ? 'tabular-nums' : LINK}`}
					>
						{wait > 0 ? `Новый код через ${wait} с` : 'Прислать новый код'}
					</Button>
					<Button variant='link'
						type='button'
						onClick={() => {
							setStep('email')
							setError('')
						}}
						disabled={busy}
						className={`px-0 py-2 ${LINK}`}
					>
						Другая почта
					</Button>
				</div>
			</Form>
		)
	}

	return (
		<Form
			key='email'
			onSubmit={submit}
			validate={field => {
				if (field.name === 'email') return emailSchema.safeParse(field.value).success
				if (field.name === 'agree' && field instanceof HTMLInputElement) return field.checked
			}}
			className='gap-0'
		>
			<Field>
				<FieldLabel htmlFor='account-email' className='font-semibold group-has-[:required]/field:after:content-none'>
					Почта
				</FieldLabel>
				<Input
					id='account-email'
					name='email'
					aria-describedby='account-email-error'
					type='email'
					autoComplete='email'
					placeholder='name@example.com'
					required
					maxLength={254}
					value={email}
					onChange={event => {
						setEmail(event.target.value)
						setError('')
					}}
					className='h-12 rounded-[var(--radius)] px-4'
				/>
				<FieldError id='account-email-error'>Проверьте адрес почты</FieldError>
			</Field>
			<Field className='mt-4'>
				<div className='flex items-start gap-3'>
					<Checkbox
						id='account-agree'
						name='agree'
						required
						aria-describedby='account-agree-error'
						className='has-[input[aria-invalid=true]]:[--checkbox-unchecked:var(--color-destructive)]'
					/>
					<FieldLabel
						htmlFor='account-agree'
						className='block cursor-pointer leading-snug font-normal group-has-[:required]/field:after:content-none'
					>
						Даю{' '}
						<Link href='/consent/account' target='_blank' className={LINK}>
							согласие на обработку персональных данных
						</Link>{' '}
						по{' '}
						<Link href='/privacy' target='_blank' className={LINK}>
							политике конфиденциальности
						</Link>
					</FieldLabel>
				</div>
				<FieldError id='account-agree-error'>Отметьте согласие</FieldError>
			</Field>
			{problem}
			<Button type='submit' disabled={busy} className={`mt-4 ${BUTTON}`}>
				Получить код
				{icon}
			</Button>
			<Button variant='link' type='submit' data-have-code disabled={busy} className={`mt-3 py-2 text-sm ${LINK}`}>
				Код уже есть
			</Button>
		</Form>
	)
}
