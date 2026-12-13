import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  ErrorState,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Icon,
  Input,
  Separator,
  Skeleton,
  type TFunction,
} from '@konnectere/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import type { AuthProvider } from '../api/types';
import { authPaths } from '../lib/paths';
import { problemStatus } from '../lib/problem';
import { safeReturnTo } from '../lib/return-to';
import { providersQueryKey } from '../session/keys';
import { useSession } from '../session/session-context';
import { AuthLayout } from './auth-layout';
import { FormAlert } from './form-error';
import { useAuthT } from '../i18n/use-auth-t';

function loginErrorMessage(code: number | undefined, t: TFunction): string {
  if (code === 401) return t('login.invalidCredentials');
  if (code === 400) return t('login.invalidInput');
  return t('common.unexpectedError');
}

interface LocalLoginFormProps {
  local: AuthProvider;
  returnTo: string | undefined;
  onError: (message: string | null) => void;
}

function LocalLoginForm({ local, returnTo, onError }: LocalLoginFormProps) {
  const t = useAuthT();
  const { client, applySession } = useSession();
  const navigate = useNavigate();
  const schema = z.object({
    identifier: z.string().trim().min(1, t('login.required')),
    password: z.string().min(1, t('login.required')),
  });
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    onError(null);
    try {
      const result = await client.loginLocal({
        identifier: values.identifier,
        password: values.password,
        provider: local.id,
        returnTo,
      });
      applySession(result.session);
      const next = safeReturnTo(result.returnTo ?? returnTo);
      void navigate(next, { replace: true });
    } catch (error) {
      form.resetField('password');
      onError(loginErrorMessage(problemStatus(error), t));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="identifier"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('login.identifier')}</FormLabel>
              <FormControl>
                <Input autoComplete="username" autoFocus {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('login.password')}</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="current-password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          {t('login.submit')}
        </Button>
        <Link
          to={authPaths.forgotPassword}
          className="text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('login.forgot')}
        </Link>
      </form>
    </Form>
  );
}

interface ProvidersStatusProps {
  query: { isPending: boolean; isError: boolean; isSuccess: boolean; refetch: () => unknown };
  empty: boolean;
}

function ProvidersStatus({ query, empty }: ProvidersStatusProps) {
  const t = useAuthT();
  if (query.isPending) return <Skeleton className="h-9 w-full" />;
  if (query.isError) {
    return (
      <ErrorState
        title={t('login.providersError')}
        description=""
        onRetry={() => void query.refetch()}
        retryLabel={t('common.retry')}
      />
    );
  }
  if (query.isSuccess && empty) {
    return <p className="text-sm text-muted-foreground">{t('login.noProviders')}</p>;
  }
  return null;
}

interface OidcButtonsProps {
  providers: AuthProvider[];
  returnTo: string | undefined;
}

function OidcButtons({ providers, returnTo }: OidcButtonsProps) {
  const t = useAuthT();
  const { client } = useSession();
  return (
    <div className="flex flex-col gap-2">
      {providers.map((provider) => (
        <Button key={provider.id} asChild variant="outline">
          <a href={client.loginUrl(provider.id, returnTo)}>
            {provider.icon ? <Icon name={provider.icon} /> : null}
            {t('login.continueWith', { name: provider.displayName })}
          </a>
        </Button>
      ))}
    </div>
  );
}

export function LoginPage() {
  const t = useAuthT();
  const { client, status } = useSession();
  const [params] = useSearchParams();
  const returnTo = params.get('returnTo') ?? undefined;
  const target = safeReturnTo(returnTo);
  const [formError, setFormError] = useState<string | null>(null);

  const providersQuery = useQuery({
    queryKey: providersQueryKey,
    queryFn: () => client.providers(),
  });
  const providers = providersQuery.data ?? [];
  const oidc = providers.filter((p) => p.flow === 'redirect');
  const local = providers.find((p) => p.flow === 'credentials');

  if (status === 'authenticated') return <Navigate to={target} replace />;

  const callbackFailed = params.has('error');
  const resetDone = params.get('reset') === '1';

  return (
    <AuthLayout title={t('login.title')} description={t('login.subtitle')}>
      <FormAlert message={resetDone ? t('login.resetDone') : null} variant="success" />
      <FormAlert message={callbackFailed ? t('login.providerError') : formError} />
      <ProvidersStatus query={providersQuery} empty={providers.length === 0} />
      {oidc.length > 0 ? <OidcButtons providers={oidc} returnTo={returnTo} /> : null}
      {oidc.length > 0 && local ? (
        <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
          <Separator className="flex-1" />
          {t('login.or')}
          <Separator className="flex-1" />
        </div>
      ) : null}
      {local ? <LocalLoginForm local={local} returnTo={returnTo} onError={setFormError} /> : null}
    </AuthLayout>
  );
}
