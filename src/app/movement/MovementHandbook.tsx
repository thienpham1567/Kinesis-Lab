"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LoadingState, PageHeading } from "@/components/WorkspaceUI";
import { MovementTopic } from "@/components/movement/MovementTopic";
import { HANDBOOK } from "@/lib/clinical/movement-handbook";

const [posture] = HANDBOOK;
const pageTitle = "Sổ tay vận động";
const pageDescription = "Hướng dẫn thực hành cho PT: quan sát, đo chức năng, chọn điều chỉnh theo vùng và đánh giá lại. Có bằng chứng, quy trình và ví dụ tiếng Việt.";

export default function MovementHandbook() {
  return (
    <Suspense fallback={<HandbookFallback />}>
      <HandbookInner />
    </Suspense>
  );
}

function HandbookFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-5" aria-busy="true">
      <PageHeading title={pageTitle} description={pageDescription} />
      <LoadingState className="panel">
        Đang mở sổ tay…
      </LoadingState>
    </div>
  );
}
function HandbookInner() {
  const searchParams = useSearchParams();
  const topic =
    HANDBOOK.find((t) => t.id === searchParams.get("tab")) ?? posture;
  const isPosture = topic.id === posture.id;
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeading
        title={pageTitle}
        description={isPosture ? pageDescription : "Kiến thức bổ trợ cho quá trình đánh giá và huấn luyện học viên."}
      />
      {/* All five topics stay in view; the posture guide leads, the rest support it. */}
      <nav
        aria-label="Chủ đề trong sổ tay"
        className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-rule bg-sheet px-4 py-1"
      >
        {HANDBOOK.map((item) => (
          <Link
            key={item.id}
            href={item.id === posture.id ? "/movement" : `/movement?tab=${item.id}`}
            aria-current={item.id === topic.id ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded px-1 text-sm font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-cobalt aria-[current=page]:font-bold aria-[current=page]:no-underline"
          >
            {item.tab}
          </Link>
        ))}
      </nav>
      <MovementTopic key={topic.id} topic={topic} />
    </div>
  );
}
