import { Button } from '@konnectere/ui';
import { Link } from 'react-router';
import { authPaths } from '../lib/paths';
import { AuthLayout } from './auth-layout';
import { useAuthT } from '../i18n/use-auth-t';

export function LoggedOutPage() {
  const t = useAuthT();
  return (
    <AuthLayout title={t('loggedOut.title')} description={t('loggedOut.description')}>
      <Button asChild>
        <Link to={authPaths.login}>{t('loggedOut.signIn')}</Link>
      </Button>
    </AuthLayout>
  );
}
