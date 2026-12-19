import { useAuth } from '../auth'

export default function Profile() {
  const { user } = useAuth()
  return (
    <div className="card mx-auto max-w-md space-y-3">
      <h1 className="text-xl font-bold">حسابي</h1>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-slate-500">المستخدم</dt><dd>{user.username}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">البريد</dt><dd>{user.email}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">الدور</dt><dd>{user.role === 'organizer' ? 'منظّم فعاليات' : 'حاضر'}</dd></div>
      </dl>
    </div>
  )
}
