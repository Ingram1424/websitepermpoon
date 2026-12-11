export default function Loading() {
  return (
    <div className="flex-1 flex flex-col p-6 space-y-5 animate-pulse">
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="h-4 w-40 bg-slate-200 rounded" />
        <div className="h-7 w-72 bg-slate-200 rounded" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-28 bg-white rounded-xl border border-slate-200" />
        <div className="h-28 bg-white rounded-xl border border-slate-200" />
        <div className="h-28 bg-white rounded-xl border border-slate-200" />
      </div>
      <div className="h-72 bg-white rounded-xl border border-slate-200" />
    </div>
  );
}
