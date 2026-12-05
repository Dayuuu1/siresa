export default function Cargando() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Cargando">
      <div className="h-7 w-56 rounded-md bg-slate-200/80" />
      <div className="mt-3 h-4 w-80 max-w-full rounded bg-slate-200/60" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
