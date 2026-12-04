export default function Loading() {
  return (
    <div aria-busy="true" aria-label="กำลังโหลดผลงาน" className="container-x py-16 sm:py-24">
      <div className="mx-auto mb-10 h-10 w-64 animate-pulse bg-bg" />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[4/3] animate-pulse bg-bg" />)}
      </div>
    </div>
  );
}
