import {
  getStructureAnatomyEvidence,
  type StructureAnatomyClaim,
  type StructureAnatomyEvidence,
} from "@/lib/clinical/structure-anatomy-evidence";

const dateLabel = (date: string) => date.split("-").reverse().join("/");

/** A sourced statement with its numbered links, in the order the record lists its sources. */
export function ClaimText({ record, claim }: { record: StructureAnatomyEvidence; claim: StructureAnatomyClaim }) {
  return (
    <>
      {claim.text}{" "}
      {claim.sourceIds.map((id) => {
        const number = record.sources.findIndex((source) => source.id === id) + 1;
        return (
          <a
            key={id}
            href={record.sources[number - 1].url}
            target="_blank"
            rel="noreferrer"
            className="ml-0.5 inline-flex min-h-6 min-w-6 items-center justify-center font-mono text-cobalt underline underline-offset-2"
            aria-label={"Nguồn " + number + " cho " + claim.label}
          >
            [{number}]
          </a>
        );
      })}
    </>
  );
}

export default function AnatomyEvidenceCard({
  structureId,
}: {
  structureId: string;
}) {
  const record = getStructureAnatomyEvidence(structureId);
  if (!record) return null;
  const sources = new Map(record.sources.map((source) => [source.id, source]));
  const numbers = new Map(record.sources.map((source, i) => [source.id, i + 1]));
  return (
    <section aria-label={`Giải phẫu có nguồn của ${record.name}`}>
      <h4 className="text-sm font-semibold text-ink">Giải phẫu theo tài liệu</h4>
      <p className="mt-1 text-xs leading-5 text-slate">
        Đối chiếu ngày {dateLabel(record.literatureCheckedAt)}. Tài liệu mô tả
        giải phẫu đại thể; mô hình 3D không xác nhận điểm bám, hướng sợi hay
        độ dày mô thật.
      </p>
      <dl className="mt-3 space-y-3 text-xs leading-6">
        {record.claims.map((fact) => (
          <div key={fact.id}>
            <dt className="font-semibold text-ink">{fact.label}</dt>
            <dd className="text-slate">
              <ClaimText record={record} claim={fact} />
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-4 border-t border-rule pt-3">
        <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-cobalt">
          Nguồn & phạm vi đối chiếu ({record.sources.length})
        </summary>
        <ol className="mt-2 space-y-2 text-xs leading-5">
          {record.sources.map((source) => (
            <li key={source.id}>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="text-cobalt underline underline-offset-2"
              >
                [{numbers.get(source.id)}] {source.title}
              </a>
              <p className="mt-0.5 text-slate">
                Đối chiếu {dateLabel(source.checkedAt)}: {source.access}
              </p>
            </li>
          ))}
        </ol>
        {record.architectureNote && !!record.architectureSources?.length && (
          <p className="mt-3 text-xs leading-6 text-slate">
            {record.architectureNote}{" "}
            {record.architectureSources.map((id) => (
              <a
                key={id}
                href={sources.get(id)!.url}
                target="_blank"
                rel="noreferrer"
                className="ml-0.5 inline-flex min-h-6 min-w-6 items-center justify-center font-mono text-cobalt underline underline-offset-2"
                aria-label={"Nguồn " + numbers.get(id) + " về cấu trúc cơ và gân"}
              >
                [{numbers.get(id)}]
              </a>
            ))}
          </p>
        )}
        <ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-6 text-slate">
          {record.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs leading-6 text-slate">
          {record.fiberMapping.reason}
        </p>
      </details>
    </section>
  );
}
