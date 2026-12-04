import type { ReviewDTO } from "@/lib/data";
import { SectionHead } from "./Sections";
import { ReviewForm } from "./Forms";
import { Reveal } from "./Motion";
import { Stars } from "./Stars";

export default function Reviews({ reviews }: { reviews: ReviewDTO[] }) {
  return (
    <section id="reviews" className="container-x py-16 sm:py-24">
      <SectionHead n="03" en="REVIEWS" th="รีวิวลูกค้า" sub="เสียงตอบรับจากเจ้าของบ้านตัวจริง" desc="ความประทับใจจริงจากลูกค้ากว่า 1,200 โครงการที่เราส่งมอบ" />
      {reviews.length > 0 && (
        <p className="-mt-4 mb-8 flex items-center justify-center gap-3 text-center text-sm text-muted sm:mb-10">
          <Stars n={Math.round(reviews.reduce((a, r) => a + r.rating, 0) / reviews.length)} />
          <span><b className="text-fg">{(reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1)} / 5</b> จาก {reviews.length} รีวิว</span>
        </p>
      )}
      <div className="swipe-row sm:grid sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
        {reviews.map((r, i) => (
          <Reveal as="article" key={r.id} delay={i * 110} className="sheet flex flex-col p-5 transition sm:p-8 duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_44px_-28px_rgba(8,26,53,.5)]">
            <Stars n={r.rating} />
            <blockquote className="mt-5 flex-1 text-base leading-relaxed text-fg/85 sm:text-lg">“{r.comment}”</blockquote>
            <footer className="mt-6 border-t border-line pt-4"><p className="font-bold">{r.name}</p><p className="text-sm text-muted">{r.role}</p></footer>
          </Reveal>
        ))}
      </div>
      <div className="mx-auto mt-14 max-w-2xl"><ReviewForm /></div>
    </section>
  );
}
