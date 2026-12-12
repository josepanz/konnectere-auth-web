import { Button } from '@konnectere/ui';
import { Link } from 'react-router';
import { useMessages } from '../i18n/i18n';
import { authPaths } from '../lib/paths';
import { AuthLayout } from './auth-layout';

export function LoggedOutPage() {
  const t = useMessages();
  return (
    <AuthLayout title={t.loggedOut.title} description={t.loggedOut.description}>
      <Button asChild>
        <Link to={authPaths.login}>{t.loggedOut.signIn}</Link>
      </Button>
    </AuthLayout>
  );
}
