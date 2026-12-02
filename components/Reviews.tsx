import type { ReviewDTO } from "@/lib/data";
import { SectionHead } from "./Sections";
import { ReviewForm } from "./Forms";
import { Reveal } from "./Motion";

/** Rating drawn as five bars (no star glyphs). */
function Bars({ n }: { n: number }) {
  return (
    <p className="flex items-center gap-1.5" role="img" aria-label={`${n} จาก 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 w-7 ${i <= n ? "bg-accent" : "bg-line"}`} />)}
      <span className="ml-2 font-mono text-xs font-bold text-accent">{n}.0 / 5</span>
    </p>
  );
}

export default function Reviews({ reviews }: { reviews: ReviewDTO[] }) {
  return (
    <section id="reviews" className="container-x py-16 sm:py-24">
      <SectionHead n="06" en="REVIEWS" th="รีวิวลูกค้า" sub="เสียงตอบรับจากเจ้าของบ้านตัวจริง" desc="ความประทับใจจริงจากลูกค้ากว่า 1,200 โครงการที่เราส่งมอบ" />
      <div className="grid gap-5 md:grid-cols-2 sm:gap-6 xl:grid-cols-3">
        {reviews.map((r, i) => (
          <Reveal as="article" key={r.id} delay={i * 110} className="sheet flex flex-col p-5 transition sm:p-8 duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_44px_-28px_rgba(8,26,53,.5)]">
            <Bars n={r.rating} />
            <blockquote className="mt-5 flex-1 text-base leading-relaxed text-fg/85 sm:text-lg">“{r.comment}”</blockquote>
            <footer className="mt-6 border-t border-line pt-4"><p className="font-bold">{r.name}</p><p className="text-sm text-muted">{r.role}</p></footer>
          </Reveal>
        ))}
      </div>
      <div className="mx-auto mt-14 max-w-2xl"><ReviewForm /></div>
    </section>
  );
}
