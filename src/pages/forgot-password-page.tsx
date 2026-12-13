import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from '@konnectere/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { authPaths } from '../lib/paths';
import { useSession } from '../session/session-context';
import { AuthLayout } from './auth-layout';
import { FormAlert } from './form-error';
import { useAuthT } from '../i18n/use-auth-t';

export function ForgotPasswordPage() {
  const t = useAuthT();
  const { client } = useSession();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const schema = z.object({ identifier: z.string().trim().min(1, t('login.required')) });
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '' },
  });

  const onSubmit = form.handleSubmit(async ({ identifier }) => {
    setError(null);
    try {
      await client.forgotPassword({ identifier });
      setSent(true);
    } catch {
      setError(t('common.unexpectedError'));
    }
  });

  return (
    <AuthLayout title={t('forgot.title')} description={t('forgot.subtitle')}>
      <FormAlert message={error} />
      <FormAlert message={sent ? t('forgot.sent') : null} variant="success" />
      {sent ? null : (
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
            <Button type="submit" loading={form.formState.isSubmitting}>
              {t('forgot.submit')}
            </Button>
          </form>
        </Form>
      )}
      <Link
        to={authPaths.login}
        className="text-center text-sm text-primary underline-offset-4 hover:underline"
      >
        {t('forgot.backToLogin')}
      </Link>
    </AuthLayout>
  );
}
