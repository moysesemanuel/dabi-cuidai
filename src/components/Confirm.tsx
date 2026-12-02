"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Texto do botão que confirma ("Remover", "Excluir"). */
  confirmLabel: string;
  /** Ação que apaga ou desfaz algo: o botão fica vermelho. */
  danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const Ctx = createContext<Confirm | null>(null);

/**
 * Confirmações do app num <dialog> nativo, no lugar de window.confirm(): a caixa do navegador trava a página
 * inteira enquanto está aberta (o tempo até tocar em "OK" conta como travamento) e não segue o visual do app.
 * O <dialog> aberto com showModal() já dá foco preso, Esc/voltar para fechar e foco de volta ao botão que abriu.
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const titleId = useId();
  const messageId = useId();

  const confirm = useCallback<Confirm>((options) => {
    // Uma confirmação nova responde "não" a uma anterior que ficou aberta.
    resolver.current?.(false);
    setRequest(options);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!request || !el || el.open) return;
    el.returnValue = "";
    el.showModal();
    // A ação segura recebe o foco: um Enter apressado não apaga nada.
    cancelButton.current?.focus();
  }, [request]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onClose = () => {
      // Esc, voltar ou toque fora deixam returnValue vazio: conta como "não".
      const ok = el.returnValue === "ok";
      el.returnValue = "";
      resolver.current?.(ok);
      resolver.current = null;
      setRequest(null);
    };
    el.addEventListener("close", onClose);

    // Toque fora para fechar no Safari, que ainda não tem closedby="any": aperto e soltura fora da caixa.
    const fallback = !("closedBy" in HTMLDialogElement.prototype);
    const outside = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) el.close();
    };
    if (fallback) {
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointerup", onUp);
    }
    return () => {
      el.removeEventListener("close", onClose);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog
        ref={dialog}
        // closedby ainda não está nos tipos do React; o atributo vai para o HTML como está.
        {...{ closedby: "any" }}
        aria-labelledby={titleId}
        aria-describedby={request?.message ? messageId : undefined}
        className="confirm-dialog"
      >
        {request && (
          <form method="dialog" className="flex flex-col gap-4">
            <h2 id={titleId} className="text-xl font-extrabold leading-snug">
              {request.title}
            </h2>
            {request.message && (
              <p id={messageId} className="text-[15px] leading-snug text-ink-soft">
                {request.message}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button ref={cancelButton} value="cancel" className="btn btn-outline h-12 text-base">
                Cancelar
              </button>
              <button value="ok" className={"btn h-12 text-base " + (request.danger ? "btn-danger" : "btn-brand")}>
                {request.confirmLabel}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </Ctx.Provider>
  );
}

/** `if (!(await confirm({ title, confirmLabel }))) return;` */
export function useConfirm(): Confirm {
  const confirm = useContext(Ctx);
  if (!confirm) throw new Error("useConfirm fora do ConfirmProvider");
  return confirm;
}
