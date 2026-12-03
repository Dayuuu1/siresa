export default function Cargando() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Cargando">
      <div className="h-8 w-64 rounded bg-slate-200" />
      <div className="h-32 rounded-xl bg-white ring-1 ring-slate-200" />
      <div className="h-64 rounded-xl bg-white ring-1 ring-slate-200" />
    </div>
  );
}
