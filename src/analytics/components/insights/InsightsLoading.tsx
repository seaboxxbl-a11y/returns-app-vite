type Props = { message?: string };

export default function InsightsLoading({ message }: Props) {
  return (
    <div className="ax-exec-card text-sm text-slate-400">
      {message ?? "Interpreting question and running Query Engine…"}
    </div>
  );
}
