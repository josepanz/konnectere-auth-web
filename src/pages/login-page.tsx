import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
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
  ErrorState,
} from '@konnectere/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { useMessages } from '../i18n/i18n';
import { authPaths } from '../lib/paths';
import { problemStatus } from '../lib/problem';
import { safeReturnTo } from '../lib/return-to';
import { providersQueryKey } from '../session/keys';
import { useSession } from '../session/session-context';
import { AuthLayout } from './auth-layout';
import { FormAlert } from './form-error';

export function LoginPage() {
  const t = useMessages();
  const { client, status, applySession } = useSession();
  const navigate = useNavigate();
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

  const schema = z.object({
    identifier: z.string().trim().min(1, t.login.required),
    password: z.string().min(1, t.login.required),
  });
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  });

  if (status === 'authenticated') return <Navigate to={target} replace />;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await client.loginLocal({
        identifier: values.identifier,
        password: values.password,
        provider: local?.id,
        returnTo,
      });
      applySession(result.session);
      const next = safeReturnTo(result.returnTo ?? returnTo);
      void navigate(next, { replace: true });
    } catch (error) {
      const code = problemStatus(error);
      form.resetField('password');
      setFormError(
        code === 401
          ? t.login.invalidCredentials
          : code === 400
            ? t.login.invalidInput
            : t.common.unexpectedError,
      );
    }
  });

  const callbackFailed = params.has('error');
  const resetDone = params.get('reset') === '1';

  return (
    <AuthLayout title={t.login.title} description={t.login.subtitle}>
      <FormAlert message={resetDone ? t.login.resetDone : null} variant="success" />
      <FormAlert message={callbackFailed ? t.login.providerError : formError} />

      {providersQuery.isPending ? <Skeleton className="h-9 w-full" /> : null}
      {providersQuery.isError ? (
        <ErrorState
          title={t.login.providersError}
          description=""
          onRetry={() => void providersQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : null}
      {providersQuery.isSuccess && providers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.login.noProviders}</p>
      ) : null}

      {oidc.length > 0 ? (
        <div className="flex flex-col gap-2">
          {oidc.map((provider) => (
            <Button key={provider.id} asChild variant="outline">
              <a href={client.loginUrl(provider.id, returnTo)}>
                {provider.icon ? <Icon name={provider.icon} /> : null}
                {t.login.continueWith(provider.displayName)}
              </a>
            </Button>
          ))}
        </div>
      ) : null}

      {oidc.length > 0 && local ? (
        <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
          <Separator className="flex-1" />
          {t.login.or}
          <Separator className="flex-1" />
        </div>
      ) : null}

      {local ? (
        <Form {...form}>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="identifier"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t.login.identifier}</FormLabel>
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
                  <FormLabel>{t.login.password}</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" loading={form.formState.isSubmitting}>
              {t.login.submit}
            </Button>
            <Link
              to={authPaths.forgotPassword}
              className="text-center text-sm text-primary underline-offset-4 hover:underline"
            >
              {t.login.forgot}
            </Link>
          </form>
        </Form>
      ) : null}
    </AuthLayout>
  );
}
