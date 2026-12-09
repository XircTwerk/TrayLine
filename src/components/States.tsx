import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  lede,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
}) {
  return (
    <header className="page-head">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
    </header>
  );
}

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{body}</p>
      {children ? <div className="empty-actions">{children}</div> : null}
    </div>
  );
}

export function ErrorNote({
  message,
  onRetry,
  children,
}: {
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="error-box">
      <p role="alert">{message}</p>
      {onRetry ? (
        <button type="button" className="btn ghost" onClick={onRetry}>
          Try again
        </button>
      ) : null}
      {children}
    </div>
  );
}

export function LoadingNote({ label }: { label: string }) {
  return (
    <div className="loading" role="status">
      <span className="scanner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
