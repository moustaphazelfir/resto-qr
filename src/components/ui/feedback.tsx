"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Notifications (remplacent les alert()) et confirmations (window.confirm)  */
/* -------------------------------------------------------------------------- */

type Tone = "success" | "error" | "info";
interface Toast {
  id: number;
  tone: Tone;
  message: string;
}

interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  /** Action destructive : bouton rouge. */
  danger?: boolean;
}

interface FeedbackContextValue {
  toast: (message: string, tone?: Tone) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const noopSubscribe = () => () => {};

const FeedbackContext = React.createContext<FeedbackContextValue | null>(null);

const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };
const tones = {
  success: "text-emerald-400",
  error: "text-red-400",
  info: "text-amber-300",
};

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const [pending, setPending] = React.useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  // true côté navigateur, false au rendu serveur (portail impossible).
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);
  const nextId = React.useRef(0);

  const dismiss = React.useCallback((id: number) => {
    setToasts((all) => all.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (message: string, tone: Tone = "success") => {
      const id = ++nextId.current;
      setToasts((all) => [...all.slice(-2), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? 6000 : 3200);
    },
    [dismiss]
  );

  const confirm = React.useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    []
  );

  const settle = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  const value = React.useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <Dialog
        open={pending !== null}
        onClose={() => settle(false)}
        title={pending?.title ?? ""}
        description={pending?.description}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => settle(false)}>
              Annuler
            </Button>
            <Button variant={pending?.danger ? "danger" : "primary"} onClick={() => settle(true)} autoFocus>
              {pending?.confirmLabel}
            </Button>
          </>
        }
      />

      {mounted &&
        createPortal(
          <div
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
          >
            {toasts.map((t) => {
              const Icon = icons[t.tone];
              return (
                <div
                  key={t.id}
                  role={t.tone === "error" ? "alert" : "status"}
                  className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-medium text-white shadow-pop"
                >
                  <Icon className={cn("mt-0.5 size-4 shrink-0", tones[t.tone])} aria-hidden="true" />
                  <p className="flex-1 leading-snug">{t.message}</p>
                  <button
                    type="button"
                    onClick={() => dismiss(t.id)}
                    aria-label="Masquer"
                    className="-m-1 rounded-md p-1 text-slate-400 hover:text-white"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = React.useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback doit être utilisé dans <FeedbackProvider>");
  return ctx;
}
