import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  badge,
  actions,
  children,
  className = '',
}: PageHeaderProps) {
  return (
    <div className={`sw-page-header ${className}`.trim()}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <div className="mb-1 hidden sm:block">{eyebrow}</div>
          )}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="sw-page-title">{title}</h1>
            {badge}
          </div>
          {description && (
            <p className="sw-page-subtitle max-w-2xl">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      {children}
    </div>
  );
}
