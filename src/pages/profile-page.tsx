import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  getInitials,
  PageHeader,
  type TFunction,
  useI18n,
} from '@konnectere/ui';
import { useState } from 'react';
import { groupPermissionsByModule } from '../lib/permissions';
import { useSession } from '../session/session-context';
import { FormAlert } from './form-error';
import { useAuthT } from '../i18n/use-auth-t';

type Session = NonNullable<ReturnType<typeof useSession>['session']>;
type Feedback = { ok: boolean; text: string } | null;

function authMethodLabel(t: TFunction, method: string): string {
  return method === 'oidc' || method === 'local' ? t(`profile.methods.${method}`) : method;
}

function IdentityCard({ session }: { session: Session }) {
  const t = useAuthT();
  const { formatDate } = useI18n();
  const name = session.displayName ?? session.username;
  const rows: [string, string][] = [
    [t('profile.username'), session.username],
    ...(session.email ? ([[t('profile.email'), session.email]] as [string, string][]) : []),
    [t('profile.userId'), session.userId],
    [t('profile.provider'), session.provider],
    [t('profile.method'), authMethodLabel(t, session.authMethod)],
    [
      t('profile.expiresAt'),
      formatDate(session.expiresAt, { dateStyle: 'medium', timeStyle: 'medium' }),
    ],
  ];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-4">
        <Avatar className="size-14">
          {session.avatarUrl ? <AvatarImage src={session.avatarUrl} alt="" /> : null}
          <AvatarFallback>{getInitials(name)}</AvatarFallback>
        </Avatar>
        <CardTitle>{name}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-all text-sm">{value}</dd>
            </div>
          ))}
          <div>
            <dt className="text-xs text-muted-foreground">{t('profile.roles')}</dt>
            <dd className="flex flex-wrap gap-1 text-sm">
              {session.roles.length === 0
                ? t('profile.noRoles')
                : session.roles.map((role) => <Badge key={role}>{role}</Badge>)}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

interface PermissionsCardProps {
  permissions: Session['permissions'];
  busy: boolean;
  feedback: Feedback;
  onRefresh: () => void;
}

function PermissionsCard({ permissions, busy, feedback, onRefresh }: PermissionsCardProps) {
  const t = useAuthT();
  const groups = groupPermissionsByModule(permissions);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>{t('profile.permissions')}</CardTitle>
        <Button variant="outline" size="sm" loading={busy} onClick={onRefresh}>
          {busy ? t('profile.refreshing') : t('profile.refreshPermissions')}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {feedback ? (
          <FormAlert message={feedback.text} variant={feedback.ok ? 'success' : 'destructive'} />
        ) : null}
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('profile.noPermissions')}</p>
        ) : (
          groups.map((group) => (
            <section key={group.module} aria-label={group.module}>
              <h3 className="mb-1 text-sm font-medium">{group.module}</h3>
              <ul className="flex flex-wrap gap-1">
                {group.permissions.map((permission) => (
                  <li key={permission}>
                    <Badge variant="secondary">{permission}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ProfilePage() {
  const t = useAuthT();
  const { session, client, applySession } = useSession();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  if (!session) return null;

  async function refreshPermissions() {
    setBusy(true);
    setFeedback(null);
    try {
      applySession(await client.refreshPermissions());
      setFeedback({ ok: true, text: t('profile.refreshed') });
    } catch {
      setFeedback({ ok: false, text: t('profile.refreshError') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <PageHeader title={t('profile.title')} description={t('profile.description')} />
      <IdentityCard session={session} />
      <PermissionsCard
        permissions={session.permissions}
        busy={busy}
        feedback={feedback}
        onRefresh={() => void refreshPermissions()}
      />
    </div>
  );
}
