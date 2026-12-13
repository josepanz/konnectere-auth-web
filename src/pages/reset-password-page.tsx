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
  type TFunction,
} from '@konnectere/ui';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { authPaths } from '../lib/paths';
import { fieldErrorsFromProblem, problemStatus } from '../lib/problem';
import { useSession } from '../session/session-context';
import { AuthLayout } from './auth-layout';
import { FormAlert } from './form-error';
import { useAuthT } from '../i18n/use-auth-t';

interface FormValues {
  password: string;
  confirm: string;
}

type FieldSetter = Pick<UseFormReturn<FormValues>, 'setError' | 'setFocus'>;

/** Pinta los errores de campo del servidor; devuelve `false` si no había ninguno aplicable. */
function applyFieldErrors(error: unknown, form: FieldSetter): boolean {
  let first: keyof FormValues | undefined;
  for (const [name, message] of Object.entries(fieldErrorsFromProblem(error, 'password'))) {
    const field = name === 'confirm' ? 'confirm' : 'password';
    form.setError(field, { type: 'server', message });
    first ??= field;
  }
  if (first) form.setFocus(first);
  return first !== undefined;
}

function resetErrorMessage(code: number | undefined, t: TFunction): string {
  return code === 401 ? t('reset.invalidToken') : t('common.unexpectedError');
}

function MissingToken() {
  const t = useAuthT();
  return (
    <AuthLayout title={t('reset.title')}>
      <FormAlert message={t('reset.missingToken')} />
      <Link
        to={authPaths.forgotPassword}
        className="text-center text-sm text-primary underline-offset-4 hover:underline"
      >
        {t('reset.requestNew')}
      </Link>
    </AuthLayout>
  );
}

const POLICY_KEYS = ['reset.policy.1', 'reset.policy.2', 'reset.policy.3'] as const;

function PasswordPolicy() {
  const t = useAuthT();
  return (
    <section aria-labelledby="password-policy" className="rounded-md bg-muted p-3 text-sm">
      <h2 id="password-policy" className="font-medium">
        {t('reset.policyTitle')}
      </h2>
      <ul className="mt-1 list-disc pl-5 text-muted-foreground">
        {POLICY_KEYS.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
    </section>
  );
}

function ResetPasswordForm({ token }: { token: string }) {
  const t = useAuthT();
  const { client } = useSession();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z
    .object({
      password: z.string().min(1, t('login.required')),
      confirm: z.string().min(1, t('login.required')),
    })
    .refine((v) => v.password === v.confirm, { path: ['confirm'], message: t('reset.mismatch') });
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setFormError(null);
    try {
      await client.resetPassword({ token, password });
      void navigate(`${authPaths.login}?reset=1`, { replace: true });
    } catch (error) {
      const code = problemStatus(error);
      const fieldErrors = code === 422 || code === 400;
      if (fieldErrors && applyFieldErrors(error, form)) return;
      setFormError(resetErrorMessage(fieldErrors ? undefined : code, t));
    }
  });

  return (
    <AuthLayout title={t('reset.title')} description={t('reset.subtitle')}>
      <FormAlert message={formError} />
      <PasswordPolicy />
      <Form {...form}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('reset.password')}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" autoFocus {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('reset.confirm')}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" loading={form.formState.isSubmitting}>
            {t('reset.submit')}
          </Button>
        </form>
      </Form>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  return token ? <ResetPasswordForm token={token} /> : <MissingToken />;
}
