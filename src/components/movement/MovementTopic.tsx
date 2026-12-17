import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type {
  Cited,
  HandbookItem,
  HandbookTopic,
} from "@/lib/clinical/movement-handbook";
import type {
  MovementSource,
  MovementSourceId,
} from "@/lib/clinical/movement-sources";
import { ROM_MOVEMENTS } from "@/lib/clinical/rom-norms";
import { ReadingProgress } from "./ReadingProgress";

export function MovementSourceLinks({
  ids,
  sources,
}: {
  ids?: MovementSourceId[];
  sources: MovementSource[];
}) {
  if (!ids?.length) return null;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-baseline">
      {ids.map((id) => {
        const index = sources.findIndex((s) => s.id === id),
          source = sources[index];
        return source ? (
          <a
            key={id}
            href={source.url}
            target="_blank"
            rel="noreferrer"
            title={source.title}
            aria-label={`Nguồn ${index + 1}: ${source.label}`}
            className="inline-flex min-h-6 min-w-6 items-center justify-center rounded px-1 font-mono text-xs font-semibold text-cobalt underline decoration-cobalt/40 underline-offset-2 hover:bg-cobalt-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
          >
            [{index + 1}]
          </a>
        ) : null;
      })}
    </span>
  );
}
function Attribution({ block, topic }: { block: Cited; topic: HandbookTopic }) {
  return (
    <>
      {block.authored ? (
        <span className="ml-1 text-xs font-medium text-slate">
          {" "}
          · Ví dụ / quy ước của app
        </span>
      ) : null}
      <MovementSourceLinks ids={block.sourceIds} sources={topic.sources} />
    </>
  );
}
function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="movement-anchor space-y-3">
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}
function Items({
  items,
  topic,
}: {
  items: HandbookItem[];
  topic: HandbookTopic;
}) {
  return (
    <ul className="max-w-4xl divide-y divide-rule text-sm leading-6 text-ink">
      {items.map((item) => (
        <li
          key={(item.lead ?? "") + item.text}
          className="py-3 first:pt-0 last:pb-0"
        >
          {item.lead ? <strong>{item.lead} </strong> : null}
          {item.text}
          <Attribution block={item} topic={topic} />
        </li>
      ))}
    </ul>
  );
}
export function MovementTopic({ topic }: { topic: HandbookTopic }) {
  const figure = topic.figure;
  const isPosture = topic.id === "posture";
  const checkedAt = topic.sources.reduce((latest, source) =>
    source.checkedAt > latest ? source.checkedAt : latest, "");
  const kneeMovement = ROM_MOVEMENTS.find((m) => m.id === "knee_flexion");
  const knee =
    kneeMovement && typeof kneeMovement.means !== "number"
      ? kneeMovement.means
      : null;
  return (
    <article
      id={`movement-article-${topic.id}`}
      aria-labelledby={`movement-${topic.id}-title`}
      className="movement-article space-y-7"
    >
      <header className="panel p-5 sm:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-x-8">
        <div className="space-y-3">
        <h2
          id={`movement-${topic.id}-title`}
          className="font-display text-xl font-bold tracking-tight text-balance text-ink sm:text-2xl"
        >
          {topic.title}
        </h2>
        <p className="max-w-3xl text-sm leading-6 text-ink">
          {topic.gist}
          {!isPosture && <Attribution block={topic} topic={topic} />}
        </p>
        </div>
        {/* Wide screens: provenance and actions sit beside the gist instead of leaving the card's right half empty. */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 lg:mt-0 lg:flex-col lg:items-start lg:justify-center lg:border-l lg:border-rule lg:pl-6">
          <span className="text-xs text-slate lg:mb-1">
            Đối chiếu đến {checkedAt.split("-").reverse().join("/")} · {topic.sources.length} nguồn
          </span>
          {isPosture && (
            <a href={`#movement-${topic.id}-regions`} className="button-secondary inline-flex min-h-11 items-center">
              Chọn vùng cần đánh giá
            </a>
          )}
          <a
            href={`#movement-${topic.id}-sources`}
            className="inline-flex min-h-11 items-center text-xs font-semibold text-cobalt underline underline-offset-4"
          >
            Nguồn nào hỗ trợ nội dung này? ↓
          </a>
        </div>
      </header>

      <ReadingProgress topicId={topic.id} />

      <div
        className={
          figure
            ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
            : ""
        }
      >
        <section id={`movement-${topic.id}-key`} aria-label="Kiến thức trọng tâm" className="movement-anchor min-w-0 space-y-3">
          <h3 className="meta-label">Nắm chắc trước khi áp dụng</h3>
          <div className="divide-y divide-rule rounded-xl border border-rule bg-sheet px-4 sm:px-5">
            {topic.keyPoints.map((point, index) => (
              <div key={point.title} className="flex gap-3 py-4">
                <span className="pt-0.5 font-mono text-xs text-cobalt">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className={`min-w-0 ${isPosture ? "max-w-[58ch]" : "max-w-[72ch]"}`}>
                  <h4 className="text-sm font-semibold text-ink">
                    {point.title}
                  </h4>
                  <p className="mt-1 text-sm leading-6 text-slate">
                    {point.text}
                    <Attribution block={point} topic={topic} />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
        {figure ? (
          <figure className="min-w-0 overflow-hidden rounded-xl border border-rule bg-sheet">
            <a
              href={figure.src}
              target="_blank"
              rel="noreferrer"
              aria-label={`Mở ảnh đầy đủ: ${figure.title}`}
              className="block bg-white p-2 focus-visible:outline-2 focus-visible:outline-cobalt"
            >
              <Image
                src={figure.src}
                alt={figure.alt}
                width={figure.width}
                height={figure.height}
                loading="eager"
                sizes="(min-width:1280px) 430px, (min-width:640px) 760px, 100vw"
                className="h-auto w-full"
              />
            </a>
            <figcaption className="space-y-2 border-t border-rule p-4 text-xs leading-5 text-slate">
              <p className="font-semibold text-ink">{figure.title}</p>
              <p>{figure.caption}</p>
              <p>{figure.author}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <a
                  href={figure.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-cobalt underline"
                >
                  Nguồn hình ↗
                </a>
                <a
                  href={figure.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cobalt underline"
                >
                  {figure.license}
                </a>
                <a
                  href={figure.src}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cobalt underline"
                >
                  Xem ảnh lớn ↗
                </a>
              </div>
              <p>{figure.changes}</p>
            </figcaption>
          </figure>
        ) : null}
      </div>

      <div id={`movement-${topic.id}-practice`} className="movement-anchor space-y-7">
      {topic.parts.map((part) => (
        <Section key={part.label} title={part.label} id={part.id ? `movement-${topic.id}-${part.id}` : undefined}>
          {part.intro ? (
            <p className="max-w-4xl text-sm leading-6 text-ink">
              {part.intro}
              <Attribution block={part} topic={topic} />
            </p>
          ) : (
            <div className="text-xs text-slate">
              <Attribution block={part} topic={topic} />
            </div>
          )}
          {part.illustration && (
            <figure className="max-w-4xl overflow-hidden rounded-xl border border-rule bg-sheet">
              <a
                href={part.illustration.src}
                target="_blank"
                rel="noreferrer"
                aria-label={`Mở ảnh đầy đủ: ${part.illustration.title}`}
                className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt"
              >
                <Image
                  src={part.illustration.src}
                  alt={part.illustration.alt}
                  width={part.illustration.width}
                  height={part.illustration.height}
                  unoptimized
                  className="h-auto w-full"
                />
              </a>
              <figcaption className="space-y-1 border-t border-rule p-4 text-sm leading-6 text-slate">
                <p className="font-semibold text-ink">{part.illustration.title}</p>
                <p>{part.illustration.caption}</p>
              </figcaption>
            </figure>
          )}
          {part.items ? <Items items={part.items} topic={topic} /> : null}
          {part.guides && (
            <div className="divide-y divide-rule border-y border-rule">
              {part.guides.map((guide) => (
                <details key={guide.id} id={`movement-${topic.id}-${guide.id}`} className="movement-anchor">
                  <summary className="min-h-11 cursor-pointer py-4 text-ink">
                    <span className="ml-1 text-base font-semibold leading-7">{guide.title}</span>
                    <span className="mt-1 block max-w-prose text-sm font-normal leading-6 text-slate">{guide.summary}</span>
                  </summary>
                  <div className="max-w-4xl space-y-4 pb-6">
                    <p className="text-xs leading-6 text-slate">Hướng dẫn ứng dụng do Kinesis Lab biên soạn. Kết quả và liều nghiên cứu bên dưới giữ đúng đối tượng, quy trình và giới hạn của từng nguồn.</p>
                    <Items items={guide.items} topic={topic} />
                  </div>
                </details>
              ))}
            </div>
          )}
          {part.table ? (
            <div>
              <div
                role="region"
                aria-label={part.label}
                tabIndex={part.table.head.length > 2 && !part.table.compact ? 0 : undefined}
                className="overflow-x-auto rounded-lg border border-rule bg-sheet"
              >
                <table className={`w-full text-left text-sm ${part.table.head.length > 2 && !part.table.compact ? "min-w-[520px]" : ""}`}>
                  <thead className="border-b border-rule bg-canvas text-xs text-slate">
                    <tr>
                      {part.table.head.map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className="px-4 py-3 font-semibold"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {part.table.rows.map((row) => (
                      <tr key={row.cells[0]} className="align-top">
                        {row.cells.map((cell, index) => (
                          <td
                            key={part.table?.head[index] ?? cell}
                            className="px-4 py-3 leading-6 text-ink"
                          >
                            {cell}
                            {/* A section-level authored label covers its authored rows; keep individual source links. */}
                            {index === row.cells.length - 1 && (!part.authored || !row.authored || row.sourceIds?.length) ? (
                              <Attribution block={row} topic={topic} />
                            ) : null}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {part.table.head.length > 2 && !part.table.compact && (
                <p className="mt-2 text-xs text-slate min-[560px]:hidden">
                  Cuộn ngang để xem các cột còn lại.
                </p>
              )}
            </div>
          ) : null}
          {part.chart === "knee-flexion" && knee ? (
            <figure className="rounded-lg border border-rule bg-sheet p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {(["M", "F"] as const).map((sex) => (
                  <div key={sex} className="rounded-lg bg-canvas p-4">
                    <p className="text-xs text-slate">
                      {sex === "M" ? "Nam" : "Nữ"} · 20–44 tuổi · PROM
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-ink">
                      {knee[sex][2]}°
                    </p>
                  </div>
                ))}
              </div>
              <figcaption className="mt-3 text-xs leading-5 text-slate">
                Biểu diễn do app dựng từ trung bình gập gối CDC. Không phải
                khoảng bình thường của cá nhân.
                <MovementSourceLinks
                  ids={part.sourceIds}
                  sources={topic.sources}
                />
              </figcaption>
            </figure>
          ) : null}
          {part.note ? (
            <p className="max-w-4xl rounded-lg bg-canvas p-3 text-xs leading-6 text-slate">
              {part.note}
              <Attribution block={part} topic={topic} />
            </p>
          ) : null}
        </Section>
      ))}
      </div>

      {isPosture ? <Section title="Hiểu lầm hay gặp">
        <div className="space-y-3">
          {topic.myths.map((m) => (
            <div
              key={m.say}
              className="grid overflow-hidden rounded-lg border border-rule bg-sheet sm:grid-cols-2"
            >
              <div className="bg-surface p-4">
                <p className="meta-label text-slate">Hay nghe</p>
                <p className="mt-2 text-sm leading-6 text-ink">{m.say}</p>
              </div>
              <div className="p-4">
                <p className="meta-label text-ink">Cách đọc bằng chứng</p>
                <p className="mt-2 text-sm leading-6 text-ink">
                  {m.real}
                  <Attribution block={m} topic={topic} />
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section> : <details className="rounded-xl border border-rule bg-sheet px-4">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-cobalt">
          Hiểu lầm hay gặp · {topic.myths.length}
        </summary>
        <div className="divide-y divide-rule border-t border-rule">
          {topic.myths.map((myth) => (
            <div key={myth.say} className="max-w-prose space-y-2 py-4 text-sm leading-6">
              <p className="font-semibold text-ink">{myth.say}</p>
              <p className="text-slate">{myth.real}<Attribution block={myth} topic={topic} /></p>
            </div>
          ))}
        </div>
      </details>}
      <section
        id={`movement-${topic.id}-apply`}
        aria-label="Áp dụng trong buổi tập"
        className="movement-anchor space-y-3 rounded-xl border border-cobalt/20 bg-cobalt-soft/50 p-5"
      >
        <h3 className="font-display text-lg font-semibold text-ink">
          Áp dụng trong buổi tập
        </h3>
        <Items items={topic.apply} topic={topic} />
        {isPosture && (
          <p className="max-w-3xl text-sm leading-6 text-slate">{topic.anatomy.note}</p>
        )}
        <Link href="/atlas" className="button-secondary inline-flex">Tra vùng giải phẫu trên Atlas 3D</Link>
        {topic.id === "rom" ? (
          <Link href="/clients" className="button-secondary">
            Mở hồ sơ học viên để ghi số đo →
          </Link>
        ) : null}
      </section>
      <Section title="Tự kiểm tra" id={`movement-${topic.id}-quiz`}>
        <div className="space-y-2">
          {topic.quiz.map((q) => (
            <details
              key={q.q}
              className="rounded-lg border border-rule bg-sheet px-4"
            >
              <summary className="cursor-pointer py-3 text-sm font-semibold leading-6 text-ink">
                {q.q}
              </summary>
              <p className="pb-4 text-sm leading-6 text-slate">
                {q.a}
                <Attribution block={q} topic={topic} />
              </p>
            </details>
          ))}
        </div>
      </Section>
      <section
        id={`movement-${topic.id}-sources`}
        aria-label="Nguồn và phạm vi đã đọc"
        className="panel movement-anchor space-y-4 p-5 sm:p-6"
      >
        <div>
          <h3 className="mt-2 font-display text-xl font-semibold text-ink">
            Nguồn và phạm vi đã đọc
          </h3>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-slate">
            Số trong bài mở trực tiếp tài liệu tương ứng. Giáo trình, hướng dẫn,
            nghiên cứu gốc và tổng quan có vai trò khác nhau; xem đúng phạm vi
            trước khi áp dụng.
          </p>
        </div>
        <ol className="divide-y divide-rule">
          {topic.sources.map((s, index) => (
            <li key={s.id} className="py-4 first:pt-0">
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs text-cobalt">
                  [{index + 1}]
                </span>
                <div className="min-w-0">
                  <p className="mb-1 text-xs font-medium text-slate">
                    {s.kind} · Kiểm tra {s.checkedAt}
                  </p>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="break-words text-sm font-semibold leading-6 text-cobalt underline decoration-cobalt/30 underline-offset-2"
                  >
                    {s.label} — {s.title} ↗
                  </a>
                  <p className="mt-2 max-w-[56ch] text-sm leading-6 text-slate [overflow-wrap:anywhere]">
                    {s.access}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="border-t border-rule pt-3 text-xs leading-6 text-slate">
          Sổ tay phục vụ học và tham khảo. Ví dụ huấn luyện không phải kế hoạch
          điều trị cá nhân; kiến thức và hình minh họa không tự xác định nguồn
          đau hay mức sẵn sàng trở lại thể thao.
        </p>
      </section>
    </article>
  );
}
