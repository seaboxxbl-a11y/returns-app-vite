import { useTranslation } from "../../i18n/LanguageProvider";
import type { DeliveryCardModel } from "../utils/deliveryDisplay";
import { statusBadgeClass } from "../utils/deliveryDisplay";

type Props = {
  model: DeliveryCardModel;
  onClick: () => void;
};

export default function DeliveryCard({ model, onClick }: Props) {
  const { t } = useTranslation();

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
          <dt>{t("deliveries.card.address")}</dt>
          <dd>{model.address}</dd>
        </div>
        <div>
          <dt>{t("common.driver")}</dt>
          <dd>{model.driver}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.vehicle")}</dt>
          <dd>{model.vehicle}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.region")}</dt>
          <dd>{model.region}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.priority")}</dt>
          <dd>{model.priority}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.window")}</dt>
          <dd>{model.deliveryWindow}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.prep")}</dt>
          <dd>{model.preparationStatus}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.signature")}</dt>
          <dd>{model.signatureStatus}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.collection")}</dt>
          <dd>{model.collectionAmount}</dd>
        </div>
        <div>
          <dt>{t("deliveries.card.notes")}</dt>
          <dd>{model.specialInstructions}</dd>
        </div>
      </dl>

      <span className={`dlv-card-badge ${statusBadgeClass(model.status)}`}>
        {model.status}
      </span>
    </button>
  );
}
