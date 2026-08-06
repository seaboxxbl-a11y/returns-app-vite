import { useEffect, type ReactNode } from "react";
import type { DeliveryCardModel } from "../utils/deliveryDisplay";

type Props = {
  model: DeliveryCardModel;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
};

export default function DeliveryDetailSlideOver({
  model,
  onClose,
  children,
  footer,
}: Props) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="dlv-slideover-root" role="dialog" aria-modal="true" aria-label={model.invoice}>
      <button
        type="button"
        className="dlv-slideover-backdrop"
        aria-label="Close delivery detail"
        onClick={onClose}
      />
      <aside className="dlv-slideover-panel">
        <header className="dlv-slideover-header">
          <div className="min-w-0">
            <p className="dlv-workspace-eyebrow">Delivery</p>
            <h2 className="dlv-workspace-title text-lg">{model.invoice}</h2>
            <p className="dlv-workspace-subtitle">{model.customer}</p>
          </div>
          <button type="button" className="dlv-btn dlv-btn-ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="dlv-slideover-body">
          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Customer information</h3>
            <dl>
              <div className="dlv-dl-row">
                <dt>Customer</dt>
                <dd>{model.customer}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Address</dt>
                <dd>{model.address}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Region</dt>
                <dd>{model.region}</dd>
              </div>
            </dl>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Invoice details</h3>
            <dl>
              <div className="dlv-dl-row">
                <dt>Invoice</dt>
                <dd>{model.invoice}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Priority</dt>
                <dd>{model.priority}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Delivery window</dt>
                <dd>{model.deliveryWindow}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Collection</dt>
                <dd>{model.collectionAmount}</dd>
              </div>
            </dl>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Preparation &amp; signature</h3>
            <dl>
              <div className="dlv-dl-row">
                <dt>Status</dt>
                <dd>{model.status}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Preparation</dt>
                <dd>{model.preparationStatus}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Signature</dt>
                <dd>{model.signatureStatus}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Driver</dt>
                <dd>{model.driver}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Vehicle</dt>
                <dd>{model.vehicle}</dd>
              </div>
            </dl>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">GPS / delivery address</h3>
            <p className="text-sm text-slate-400">
              {model.address !== "—"
                ? model.address
                : `Region: ${model.region} — map view coming soon`}
            </p>
          </section>

          {model.specialInstructions !== "—" && (
            <section className="dlv-slideover-section">
              <h3 className="dlv-slideover-section-title">Notes</h3>
              <p className="text-sm text-slate-300">{model.specialInstructions}</p>
            </section>
          )}

          {children}
        </div>

        {footer ? <footer className="dlv-slideover-footer">{footer}</footer> : null}
      </aside>
    </div>
  );
}
