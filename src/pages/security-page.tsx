import { Button, createDataTableColumns, DataTable, PageHeader, useI18n } from '@konnectere/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { LoginEvent, LoginEventsPage } from '../api/types';
import { loginEventsQueryKey } from '../session/keys';
import { useSession } from '../session/session-context';
import { useAuthT } from '../i18n/use-auth-t';

const PAGE_SIZE = 20;
const columnHelper = createDataTableColumns<LoginEvent>();

export function SecurityPage() {
  const t = useAuthT();
  const { formatDate } = useI18n();
  const { client } = useSession();
  const query = useInfiniteQuery<
    LoginEventsPage,
    Error,
    LoginEvent[],
    readonly unknown[],
    string | undefined
  >({
    queryKey: [...loginEventsQueryKey, PAGE_SIZE],
    initialPageParam: undefined,
    queryFn: ({ pageParam }) => client.loginEvents({ limit: PAGE_SIZE, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((page) => page.items),
  });

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('createdAt', {
          header: t('security.date'),
          cell: (info) => formatDate(info.getValue(), { dateStyle: 'medium', timeStyle: 'medium' }),
        }),
        columnHelper.accessor('type', { header: t('security.event') }),
        columnHelper.accessor((row) => row.provider ?? '', {
          id: 'provider',
          header: t('security.provider'),
        }),
        columnHelper.accessor((row) => row.method ?? '', {
          id: 'method',
          header: t('security.method'),
        }),
        columnHelper.accessor((row) => row.ip ?? '', { id: 'ip', header: t('security.ip') }),
        columnHelper.accessor((row) => row.userAgent ?? '', {
          id: 'userAgent',
          header: t('security.device'),
        }),
      ]),
    [t],
  );

  return (
    <div className="flex flex-col gap-4 p-4">
      <PageHeader title={t('security.title')} description={t('security.description')} />
      <DataTable
        aria-label={t('security.title')}
        columns={columns}
        data={query.data ?? []}
        getRowId={(row) => row.id}
        loading={query.isPending}
        error={query.isError ? t('security.loadError') : undefined}
        onRetry={() => void query.refetch()}
        emptyTitle={t('security.empty')}
        disablePagination
      />
      {query.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t('security.loadMore')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
