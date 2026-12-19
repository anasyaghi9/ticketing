import { useAuthStore } from '@/stores/auth'
import { Card, PageHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useT } from '@/i18n'

export function ProfilePage() {
  const { t } = useT()
  const user = useAuthStore((s) => s.user)
  if (!user) return null
  const rows: [string, React.ReactNode][] = [
    [t('Username'), user.username], [t('Email'), user.email],
    [t('Role'), <Badge key="r" tone={user.role === 'organizer' ? 'info' : 'neutral'}>{user.role === 'organizer' ? t('Organizer') : t('Attendee')}</Badge>],
  ]
  return (
    <div className="max-w-xl">
      <PageHeader title={t('Profile')} description={t('Your account details. Profile editing is not available yet.')} />
      <Card><dl className="divide-y divide-border">{rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between py-3 text-sm"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
      ))}</dl></Card>
    </div>
  )
}
