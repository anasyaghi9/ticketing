import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLogin, useRegister } from './hooks'
import { Button } from '@/components/ui/Button'
import { Input, PasswordInput } from '@/components/ui/Input'
import { Card, PageHeader } from '@/components/ui/Card'
import { InlineAlert } from '@/components/feedback/States'
import { getErrorMessage, getFieldErrors, getStatus } from '@/lib/errors'
import { useT } from '@/i18n'

function Shell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  useT()
  return (
    <div className="mx-auto max-w-md py-4">
      <PageHeader title={title} description={subtitle} />
      <Card className="space-y-4 p-6">{children}</Card>
      <p className="mt-5 text-center text-sm text-muted">{footer}</p>
    </div>
  )
}

const loginSchema = z.object({ username: z.string().min(1, 'Enter your username.'), password: z.string().min(1, 'Enter your password.') })
type LoginForm = z.infer<typeof loginSchema>

export function LoginPage() {
  const { t } = useT()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const login = useLogin()
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })
  const msg = login.isError ? (getStatus(login.error) === 401 ? t('Incorrect username or password.') : getErrorMessage(login.error)) : ''
  return (
    <Shell title={t('Welcome back')} subtitle={t('Sign in to manage your bookings.')} footer={<>{t('New here?')} <Link className="font-medium text-blue-700 hover:underline" to="/register">{t('Create an account')}</Link></>}>
      {msg && <InlineAlert>{msg}</InlineAlert>}
      <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => login.mutate(v, { onSuccess: () => nav(from, { replace: true }) }))}>
        <Input label="Username" autoComplete="username" error={errors.username?.message} {...register('username')} />
        <PasswordInput label="Password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" className="w-full" size="lg" loading={login.isPending}>{t('Sign in')}</Button>
      </form>
    </Shell>
  )
}

const registerSchema = z.object({
  username: z.string().min(3, 'At least 3 characters.').max(150, 'Too long.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'At least 8 characters.'),
})
type RegisterForm = z.infer<typeof registerSchema>

export function RegisterPage() {
  const { t } = useT()
  const nav = useNavigate()
  const reg = useRegister()
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) })
  const server = reg.isError ? getFieldErrors(reg.error) : {}
  const general = reg.isError && Object.keys(server).length === 0 ? getErrorMessage(reg.error) : ''
  return (
    <Shell title={t('Create your account')} subtitle={t('Book seats in minutes.')} footer={<>{t('Already registered?')} <Link className="font-medium text-blue-700 hover:underline" to="/login">{t('Sign in')}</Link></>}>
      {general && <InlineAlert>{general}</InlineAlert>}
      <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => reg.mutate(v, { onSuccess: () => nav('/', { replace: true }) }))}>
        <Input label="Username" autoComplete="username" error={errors.username?.message ?? server.username} {...register('username')} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message ?? server.email} {...register('email')} />
        <PasswordInput label="Password" autoComplete="new-password" hint="Use at least 8 characters." error={errors.password?.message ?? server.password} {...register('password')} />
        <Button type="submit" className="w-full" size="lg" loading={reg.isPending}>{t('Create account')}</Button>
      </form>
    </Shell>
  )
}
