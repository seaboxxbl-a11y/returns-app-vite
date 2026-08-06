import type { DeliveryCardModel } from "../utils/deliveryDisplay";
import { statusBadgeClass } from "../utils/deliveryDisplay";

type Props = {
  model: DeliveryCardModel;
  onClick: () => void;
};

export default function DeliveryCard({ model, onClick }: Props) {
  return (
    <button
      type="button"
      className={`dlv-card ${model.signed ? "dlv-card--signed" : "dlv-card--pending"}`}
      data-delivery-id={model.id}
      aria-label={`Open delivery ${model.invoice}`}
      onClick={onClick}
    >
      <p className="dlv-card-invoice">{model.invoice}</p>
      <p className="dlv-card-customer">{model.customer}</p>

      <dl className="dlv-card-meta">
        <div>
          <dt>Address</dt>
          <dd>{model.address}</dd>
        </div>
        <div>
          <dt>Driver</dt>
          <dd>{model.driver}</dd>
        </div>
        <div>
          <dt>Vehicle</dt>
          <dd>{model.vehicle}</dd>
        </div>
        <div>
          <dt>Region</dt>
          <dd>{model.region}</dd>
        </div>
        <div>
          <dt>Priority</dt>
          <dd>{model.priority}</dd>
        </div>
        <div>
          <dt>Window</dt>
          <dd>{model.deliveryWindow}</dd>
        </div>
        <div>
          <dt>Prep</dt>
          <dd>{model.preparationStatus}</dd>
        </div>
        <div>
          <dt>Signature</dt>
          <dd>{model.signatureStatus}</dd>
        </div>
        <div>
          <dt>Collection</dt>
          <dd>{model.collectionAmount}</dd>
        </div>
        <div>
          <dt>Notes</dt>
          <dd>{model.specialInstructions}</dd>
        </div>
      </dl>

      <div className="dlv-card-footer">
        <span className={`dlv-badge ${statusBadgeClass(model.status)}`}>
          {model.status}
        </span>
        <span className="dlv-badge dlv-badge--muted">{model.preparationStatus}</span>
        <span
          className={`dlv-badge ${
            model.signed ? "dlv-badge--success" : "dlv-badge--pending"
          }`}
        >
          {model.signatureStatus}
        </span>
      </div>
    </button>
  );
}
