type Props = { message?: string };

export default function ReportLoading({ message }: Props) {
  return (
    <div className="ax-exec-card text-sm text-slate-400">
      {message ?? "Building report via Query Engine…"}
    </div>
  );
}
