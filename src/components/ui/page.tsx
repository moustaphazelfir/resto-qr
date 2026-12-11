import * as React from "react";
import { cn } from "@/lib/utils";

/** En-tête de page : titre, phrase d'aide, actions alignées à droite. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  meta,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <header className="mb-8 space-y-4">
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-950">{title}</h1>
            {meta}
          </div>
          {description && <p className="max-w-2xl text-[15px] font-medium text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-[1.5rem] border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center",
        className
      )}
    >
      <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-glacier text-primary">
        <Icon className="size-7" />
      </div>
      <h2 className="text-lg font-bold text-slate-950">{title}</h2>
      <p className="mt-1 max-w-sm text-[15px] font-medium text-slate-500">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const published = status === "published";
  const archived = status === "archived";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold",
        published && "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15",
        archived && "bg-slate-100 text-slate-500",
        !published && !archived && "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15"
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          published ? "bg-emerald-500" : archived ? "bg-slate-400" : "bg-amber-500"
        )}
        aria-hidden="true"
      />
      {published ? "En ligne" : archived ? "Archivée" : "Brouillon"}
    </span>
  );
}

/** Squelette de chargement : garde la mise en page stable pendant la requête. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-slate-200/70", className)} aria-hidden="true" />;
}

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-36 rounded-[1.5rem]" />
        <Skeleton className="h-36 rounded-[1.5rem]" />
        <Skeleton className="h-36 rounded-[1.5rem]" />
        <Skeleton className="h-36 rounded-[1.5rem]" />
      </div>
    </div>
  );
}
