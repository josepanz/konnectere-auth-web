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
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { useMessages } from '../i18n/i18n';
import { authPaths } from '../lib/paths';
import { fieldErrorsFromProblem, problemStatus } from '../lib/problem';
import { useSession } from '../session/session-context';
import { AuthLayout } from './auth-layout';
import { FormAlert } from './form-error';

export function ResetPasswordPage() {
  const t = useMessages();
  const { client } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z
    .object({
      password: z.string().min(1, t.login.required),
      confirm: z.string().min(1, t.login.required),
    })
    .refine((v) => v.password === v.confirm, { path: ['confirm'], message: t.reset.mismatch });
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    if (!token) return;
    setFormError(null);
    try {
      await client.resetPassword({ token, password });
      void navigate(`${authPaths.login}?reset=1`, { replace: true });
    } catch (error) {
      const code = problemStatus(error);
      if (code === 422 || code === 400) {
        const fields = fieldErrorsFromProblem(error, 'password');
        let first: keyof Values | undefined;
        for (const [name, message] of Object.entries(fields)) {
          const field = name === 'confirm' ? 'confirm' : 'password';
          form.setError(field, { type: 'server', message });
          first ??= field;
        }
        if (first) form.setFocus(first);
        else setFormError(t.common.unexpectedError);
      } else if (code === 401) {
        setFormError(t.reset.invalidToken);
      } else {
        setFormError(t.common.unexpectedError);
      }
    }
  });

  if (!token) {
    return (
      <AuthLayout title={t.reset.title}>
        <FormAlert message={t.reset.missingToken} />
        <Link
          to={authPaths.forgotPassword}
          className="text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {t.reset.requestNew}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t.reset.title} description={t.reset.subtitle}>
      <FormAlert message={formError} />
      <section aria-labelledby="password-policy" className="rounded-md bg-muted p-3 text-sm">
        <h2 id="password-policy" className="font-medium">
          {t.reset.policyTitle}
        </h2>
        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
          {t.reset.policy.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
      <Form {...form}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.reset.password}</FormLabel>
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
                <FormLabel>{t.reset.confirm}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" loading={form.formState.isSubmitting}>
            {t.reset.submit}
          </Button>
        </form>
      </Form>
    </AuthLayout>
  );
}
