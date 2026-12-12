import { Alert, AlertDescription } from '@konnectere/ui';
import { useEffect, useRef } from 'react';

/** Alerta de error de formulario: `aria-live` asertivo y recibe el foco al aparecer. */
export function FormAlert({
  message,
  variant = 'destructive',
}: {
  message: string | null;
  variant?: 'destructive' | 'success';
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message && variant === 'destructive') ref.current?.focus();
  }, [message, variant]);
  if (!message) return null;
  return (
    <Alert
      ref={ref}
      variant={variant}
      tabIndex={-1}
      role={variant === 'destructive' ? 'alert' : 'status'}
      aria-live={variant === 'destructive' ? 'assertive' : 'polite'}
    >
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
