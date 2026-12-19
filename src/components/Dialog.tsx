import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface DialogOptions {
  title: string;
  message: ReactNode;
  confirmText?: string;
  variant?: 'default' | 'announcement';
}

interface InternalState {
  options: DialogOptions;
  kind: 'confirm' | 'alert';
  resolve: (ok: boolean) => void;
}

interface DialogApi {
  confirm: (options: DialogOptions) => Promise<boolean>;
  alert: (options: DialogOptions) => Promise<void>;
}

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InternalState | null>(null);
  const confirming = state?.kind === 'confirm';
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialFocus = useRef<HTMLButtonElement>(null);

  function close(ok: boolean) {
    state?.resolve(ok);
    setState(null);
  }

  const confirm = useCallback((options: DialogOptions) => {
    return new Promise<boolean>((resolve) => {
      setState({ options, kind: 'confirm', resolve });
    });
  }, []);

  const alert = useCallback((options: DialogOptions) => {
    return new Promise<void>((resolve) => {
      setState({
        options,
        kind: 'alert',
        resolve: () => resolve(),
      });
    });
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    initialFocus.current?.focus();
    return () => dialog.close();
  }, [state]);

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}
      {state && (
        <dialog
          ref={dialogRef}
          className="dialog-overlay"
          aria-label={state.options.title}
          onCancel={() => close(false)}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close(false);
          }}
        >
          <div
            className={`dialog-card${
              state.options.variant === 'announcement' ? ' dialog-card-announcement' : ''
            }`}
          >
            <h3 className="dialog-title">{state.options.title}</h3>
            {typeof state.options.message === 'string' ? (
              <p className="dialog-message">{state.options.message}</p>
            ) : (
              <div className="dialog-message">{state.options.message}</div>
            )}
            <div className="dialog-actions">
              {confirming && (
                <button
                  type="button"
                  className="dialog-btn dialog-btn-secondary"
                  onClick={() => close(false)}
                  ref={initialFocus}
                >
                  取消
                </button>
              )}
              <button
                type="button"
                className={`dialog-btn ${confirming ? 'dialog-btn-danger' : 'dialog-btn-primary'}`}
                onClick={() => close(true)}
                ref={confirming ? null : initialFocus}
              >
                {state.options.confirmText ?? (confirming ? '确定' : '知道了')}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used within DialogProvider');
  return ctx;
}
