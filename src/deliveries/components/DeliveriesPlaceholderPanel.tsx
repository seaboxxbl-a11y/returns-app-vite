type Props = {
  title: string;
  description: string;
};

export default function DeliveriesPlaceholderPanel({ title, description }: Props) {
  return (
    <div className="dlv-panel-card">
      <h2 className="text-base font-semibold text-slate-100">{title}</h2>
      <p className="mt-2 text-sm text-slate-400">{description}</p>
    </div>
  );
}
