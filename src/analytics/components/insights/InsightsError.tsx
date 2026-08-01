type Props = { message: string };

export default function InsightsError({ message }: Props) {
  return (
    <div className="ax-exec-card border border-rose-500/30 bg-rose-950/30 text-sm text-rose-200">
      {message}
    </div>
  );
}
