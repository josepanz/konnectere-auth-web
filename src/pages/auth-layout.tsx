import {
  BrandLogo,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@konnectere/ui';
import type { ReactNode } from 'react';

/** Tarjeta centrada con marca, común a las pantallas públicas. */
export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center gap-6 p-4">
      <div className="flex justify-center">
        <BrandLogo />
      </div>
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-xl">
            {title}
          </CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
      </Card>
    </main>
  );
}
