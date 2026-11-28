import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Eye, RotateCcw, ScrollText, Search } from 'lucide-react';
import { auditApi } from '../lib/api.ts';
import { formatAuditAction, formatAuditTarget, formatDate } from '../lib/format.ts';
import { getApiErrorMessage } from '../lib/http.ts';
import type { AuditLog, AuditLogQuery, Pagination } from '../types/api.ts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  LoadingPanel,
  Modal,
  Spinner,
  inputClass,
} from './ui.tsx';

const ACTION_OPTIONS = [
  'LOGIN',
  'LOGOUT',
  'CREATE_MENU',
  'UPDATE_MENU',
  'DELETE_MENU',
  'CREATE_ORDER',
  'UPDATE_ORDER_STATUS',
  'CREATE_STALL',
  'UPDATE_STALL',
  'DELETE_STALL',
  'CREATE_REVIEW',
  'UPDATE_REVIEW',
  'DELETE_REVIEW',
  'CREATE_FLAG',
  'UPDATE_FLAG',
  'CREATE_USER',
  'UPDATE_USER',
];

const TARGET_OPTIONS = ['USERS', 'MENU_ITEMS', 'ORDERS', 'STALLS', 'REVIEWS', 'FLAGS'];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface FilterForm {
  action: string;
  targetTable: string;
  targetId: string;
  userId: string;
  from: string;
  to: string;
}

const emptyFilters: FilterForm = {
  action: '',
  targetTable: '',
  targetId: '',
  userId: '',
  from: '',
  to: '',
};

const POSITIVE_INT = /^[1-9]\d*$/;

/** Hanya kirim filter yang terisi; parameter kosong tidak dikirim ke backend. */
function toQuery(filters: FilterForm, page: number, pageSize: number): AuditLogQuery {
  const query: AuditLogQuery = { page, pageSize };

  if (filters.action) query.action = filters.action;
  if (filters.targetTable) query.targetTable = filters.targetTable;
  if (filters.targetId.trim()) query.targetId = Number(filters.targetId.trim());
  if (filters.userId.trim()) query.userId = Number(filters.userId.trim());
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;

  return query;
}

function validateFilters(filters: FilterForm): string | null {
  if (filters.targetId.trim() && !POSITIVE_INT.test(filters.targetId.trim())) {
    return 'Target ID harus bilangan bulat positif.';
  }

  if (filters.userId.trim() && !POSITIVE_INT.test(filters.userId.trim())) {
    return 'User ID harus bilangan bulat positif.';
  }

  if (filters.from && filters.to && filters.from > filters.to) {
    return 'Tanggal awal tidak boleh melewati tanggal akhir.';
  }

  return null;
}

function metadataObject(metadata: AuditLog['metadata']): Record<string, unknown> | null {
  if (metadata && typeof metadata === 'object') return metadata;
  return null;
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function resultTone(result: unknown): 'success' | 'danger' | 'neutral' {
  if (result === 'success') return 'success';
  if (result === 'failed') return 'danger';
  return 'neutral';
}

export function AuditLogPanel() {
  const [form, setForm] = useState<FilterForm>(emptyFilters);
  const [applied, setApplied] = useState<FilterForm>(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [items, setItems] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await auditApi.list(toQuery(applied, page, pageSize));
      setItems(result.items);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
      setItems([]);
      setPagination(null);
    } finally {
      setIsLoading(false);
    }
  }, [applied, page, pageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [load]);

  async function openDetail(id: number): Promise<void> {
    setDetailId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      // Detail selalu diambil ulang dari GET /audit-logs/:id, bukan dari baris tabel.
      setDetail(await auditApi.get(id));
    } catch (detailLoadError) {
      setDetailError(getApiErrorMessage(detailLoadError));
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail(): void {
    setDetailId(null);
    setDetail(null);
    setDetailError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const message = validateFilters(form);
    setFormError(message);

    if (message) return;

    setPage(1);
    setApplied({ ...form });
  }

  function handleReset(): void {
    setForm(emptyFilters);
    setFormError(null);
    setPage(1);
    setApplied(emptyFilters);
  }

  const totalPages = pagination?.totalPages ?? 0;
  const total = pagination?.total ?? 0;
  const firstRow = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastRow = Math.min(page * pageSize, total);
  const detailMeta = metadataObject(detail?.metadata ?? null);

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
        <ScrollText className="size-5 text-primary" aria-hidden="true" />
        Riwayat Aktivitas
      </h2>

      <Card className="mb-4 p-4">
        <form className="space-y-3" onSubmit={handleSubmit} aria-label="Filter audit log">
          {formError ? <Alert tone="error">{formError}</Alert> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Aksi" htmlFor="audit-action">
              <select
                id="audit-action"
                className={inputClass}
                value={form.action}
                onChange={(event) => setForm({ ...form, action: event.target.value })}
              >
                <option value="">Semua aksi</option>
                {ACTION_OPTIONS.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tabel target" htmlFor="audit-target-table">
              <select
                id="audit-target-table"
                className={inputClass}
                value={form.targetTable}
                onChange={(event) => setForm({ ...form, targetTable: event.target.value })}
              >
                <option value="">Semua tabel</option>
                {TARGET_OPTIONS.map((target) => (
                  <option key={target} value={target}>
                    {target}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Target ID" htmlFor="audit-target-id">
                <input
                  id="audit-target-id"
                  className={inputClass}
                  inputMode="numeric"
                  placeholder="mis. 1"
                  value={form.targetId}
                  onChange={(event) => setForm({ ...form, targetId: event.target.value })}
                />
              </Field>
              <Field label="User ID" htmlFor="audit-user-id">
                <input
                  id="audit-user-id"
                  className={inputClass}
                  inputMode="numeric"
                  placeholder="mis. 1"
                  value={form.userId}
                  onChange={(event) => setForm({ ...form, userId: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Dari tanggal" htmlFor="audit-from">
              <input
                id="audit-from"
                type="date"
                className={inputClass}
                value={form.from}
                onChange={(event) => setForm({ ...form, from: event.target.value })}
              />
            </Field>
            <Field label="Sampai tanggal" htmlFor="audit-to">
              <input
                id="audit-to"
                type="date"
                className={inputClass}
                value={form.to}
                onChange={(event) => setForm({ ...form, to: event.target.value })}
              />
            </Field>
            <div className="flex items-end gap-2">
              <Button type="submit" className="flex-1" disabled={isLoading}>
                <Search className="size-4" aria-hidden="true" />
                Terapkan
              </Button>
              <Button variant="secondary" onClick={handleReset} disabled={isLoading}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {error ? (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      {isLoading ? (
        <LoadingPanel message="Memuat riwayat audit..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="Tidak ada catatan"
          message="Tidak ada aktivitas yang cocok dengan filter ini."
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border bg-surface-muted text-[11px] uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-4 py-3 font-bold">ID</th>
                <th className="px-4 py-3 font-bold">Waktu</th>
                <th className="px-4 py-3 font-bold">Pengguna</th>
                <th className="px-4 py-3 font-bold">Aksi</th>
                <th className="px-4 py-3 font-bold">Target</th>
                <th className="px-4 py-3 font-bold">
                  <span className="sr-only">Detail</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-xs text-text-muted">#{log.id}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-text-muted">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="m-0 font-semibold">{log.userName ?? '-'}</p>
                    <p className="m-0 text-xs text-text-muted">
                      {log.userEmail ?? '-'} · ID {log.userId ?? '-'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="primary">{log.action}</Badge>
                    <p className="m-0 mt-1 text-xs text-text-muted">{formatAuditAction(log.action)}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-text-muted">
                    {formatAuditTarget(log.targetTable)} ({log.targetTable}) #{log.targetId ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="secondary"
                      className="h-8 px-3 text-xs"
                      onClick={() => void openDetail(log.id)}
                      aria-label={`Lihat detail audit #${log.id}`}
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      Detail
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <nav
        className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"
        aria-label="Pagination audit log"
      >
        <p className="m-0 text-text-muted">
          Menampilkan {firstRow}–{lastRow} dari {total} catatan
          {totalPages > 0 ? ` · Halaman ${page} dari ${totalPages}` : ''}
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor="audit-page-size" className="text-text-muted">
            Per halaman
          </label>
          <select
            id="audit-page-size"
            className={`${inputClass} w-20`}
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={isLoading || page <= 1}
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Sebelumnya
          </Button>
          <Button
            variant="secondary"
            onClick={() => setPage((current) => current + 1)}
            disabled={isLoading || totalPages === 0 || page >= totalPages}
            aria-label="Halaman berikutnya"
          >
            Berikutnya
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </nav>

      {detailId !== null ? (
        <Modal
          title={`Detail Audit #${detailId}`}
          onClose={closeDetail}
          footer={
            <Button variant="secondary" onClick={closeDetail}>
              Tutup
            </Button>
          }
        >
          {detailLoading ? (
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <Spinner /> Memuat detail...
            </div>
          ) : detailError ? (
            <Alert tone="error">{detailError}</Alert>
          ) : detail ? (
            <div className="space-y-4 text-sm">
              <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-2">
                <dt className="font-semibold text-text-muted">Waktu</dt>
                <dd className="m-0">{formatDate(detail.createdAt)}</dd>
                <dt className="font-semibold text-text-muted">Pengguna</dt>
                <dd className="m-0">
                  {detail.userName ?? '-'} ({detail.userEmail ?? '-'}) · ID {detail.userId ?? '-'}
                </dd>
                <dt className="font-semibold text-text-muted">Aksi</dt>
                <dd className="m-0">
                  <Badge tone="primary">{detail.action}</Badge>
                </dd>
                <dt className="font-semibold text-text-muted">Target</dt>
                <dd className="m-0">
                  {detail.targetTable} #{detail.targetId ?? '-'}
                </dd>
                <dt className="font-semibold text-text-muted">IP address</dt>
                <dd className="m-0 font-mono text-xs">{displayValue(detailMeta?.ip_address)}</dd>
                <dt className="font-semibold text-text-muted">User agent</dt>
                <dd className="m-0 break-all font-mono text-xs">
                  {displayValue(detailMeta?.user_agent)}
                </dd>
                {detailMeta && 'result' in detailMeta ? (
                  <>
                    <dt className="font-semibold text-text-muted">Hasil</dt>
                    <dd className="m-0">
                      <Badge tone={resultTone(detailMeta.result)}>
                        {displayValue(detailMeta.result)}
                      </Badge>
                    </dd>
                  </>
                ) : null}
              </dl>
              <div>
                <p className="mb-1.5 font-semibold">Metadata</p>
                <pre className="m-0 max-h-64 overflow-auto rounded-control border border-border bg-surface-muted p-3 text-xs">
                  {detail.metadata === null
                    ? 'null'
                    : typeof detail.metadata === 'string'
                      ? detail.metadata
                      : JSON.stringify(detail.metadata, null, 2)}
                </pre>
              </div>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </section>
  );
}
