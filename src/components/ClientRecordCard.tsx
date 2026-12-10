"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/components/WorkspaceUI";
import { useTheme } from "@/components/ThemeProvider";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { PARQ_ITEMS } from "@/lib/clinical/safety";
import type { Client } from "@/lib/types";

export function clientStatus(client: Client) {
  const parq = client.red_flags?.parq ?? {};
  const redNight =
    parq.red_night === true || parq.chest === true || parq.dizzy === true;
  const hasCaution =
    (client.medical_conditions?.length ?? 0) > 0 ||
    (client.medications?.length ?? 0) > 0 ||
    (client.orthopedic_issues?.length ?? 0) > 0 ||
    PARQ_ITEMS.some((question) => parq[question.id] === true);
  const screeningComplete = PARQ_ITEMS.every(
    (question) => typeof parq[question.id] === "boolean",
  );

  return redNight
    ? {
        level: "referral",
        label: "Cần chuyển khám BS",
        className: "border-crimson/25 bg-crimson-soft text-ink",
        icon: "alert" as const,
      }
    : hasCaution
      ? {
          level: "caution",
          label: "Cần điều chỉnh tải / bài tập",
          className: "border-caution/25 bg-caution-soft text-ink",
          icon: "activity" as const,
        }
      : !screeningComplete ? {
          level: "incomplete",
          label: "Chưa hoàn tất sàng lọc",
          className: "border-rule bg-canvas text-slate",
          icon: "clock" as const,
        }
      : {
          level: "standard",
          label: "Chưa ghi nhận cảnh báo trong hồ sơ",
          className: "border-cleared/25 bg-cleared-soft text-ink",
          icon: "check" as const,
        };
}

export function ClientRecordCard({
  client,
  onDelete,
  deleteButtonRef,
}: {
  client: Client;
  onDelete?: () => void;
  deleteButtonRef?: (node: HTMLButtonElement | null) => void;
}) {
  const status = clientStatus(client);
  const { resolved } = useTheme();
  const initials = client.name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("");
  return (
    <SpotlightCard
      theme={resolved}
      spotlightColor="var(--mark)"
      spotlightSize={280}
      intensity={resolved === "light" ? 0.4 : 0.2}
      proximity={0}
      flare={false}
      style={{
        "--spotlight-card-surface": "var(--sheet)",
        "--spotlight-card-border": "transparent",
      } as CSSProperties}
      className="panel group flex min-w-0 flex-col p-5 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-cobalt/50 hover:shadow-[0_12px_26px_-14px_color-mix(in_srgb,var(--shade)_18%,transparent)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-rule bg-surface/70 text-sm font-semibold text-ink transition-colors group-hover:border-cobalt/40 group-hover:bg-cobalt-soft">
            {initials}
          </span>
          <div className="min-w-0">
            <h3 className="break-words text-base font-semibold text-ink transition-colors group-hover:text-cobalt">
              <Link
                href={`/clients/${client.id}`}
                className="focus:outline-hidden after:absolute after:inset-0 after:content-['']"
              >
                {client.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-xs leading-5 text-slate">
              {client.age != null ? `${client.age} tuổi` : "Chưa rõ tuổi"} ·{" "}
              {client.sex ?? "Chưa rõ giới"}
            </p>
          </div>
        </div>

        {onDelete && (
          <div className="relative z-10 -mt-1 -mr-1 shrink-0">
            <button
              ref={deleteButtonRef}
              type="button"
              className="flex size-11 items-center justify-center rounded-xl text-slate transition-colors hover:bg-crimson-soft hover:text-crimson focus-visible:outline-2 focus-visible:outline-crimson"
              aria-label={`Xóa hồ sơ ${client.name}`}
              title="Xóa hồ sơ"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDelete();
              }}
            >
              <Icon name="trash" className="size-4" />
            </button>
            <span role="tooltip" className="tooltip-bubble">
              Xóa hồ sơ
            </span>
          </div>
        )}
      </div>
      <span
        className={`mt-4 flex w-fit max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${status.className}`}
      >
        <Icon name={status.icon} className="size-3.5" />
        {status.label}
      </span>
      <p className="mt-4 break-words text-sm leading-6 text-ink">
        <span className="font-medium text-slate">Mục tiêu · </span>
        {client.goals || "Chưa cập nhật mục tiêu tập luyện."}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(client.medical_conditions ?? []).map((condition, index) => (
          <span
            key={`${condition.name}-${index}`}
            className="max-w-full break-words rounded-md bg-surface px-2 py-1 text-xs leading-5 text-ink"
          >
            {condition.name}
          </span>
        ))}
        {(client.medications ?? []).map((medication, index) => (
          <span
            key={`${medication.name}-${index}`}
            className="max-w-full break-words rounded-md bg-caution-soft px-2 py-1 text-xs leading-5 text-ink"
          >
            Thuốc: {medication.name}
          </span>
        ))}
        {(client.orthopedic_issues ?? []).map((issue, index) => (
          <span
            key={`${issue.region}-${index}`}
            className="max-w-full break-words rounded-md bg-cobalt-soft px-2 py-1 text-xs leading-5 text-ink"
          >
            Cơ xương khớp: {issue.region}
          </span>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-xs mt-5">
        <span className="min-w-0 wrap-anywhere text-slate">
          {client.training_level ?? "Chưa phân cấp độ"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface/75 px-2.5 py-1.5 font-semibold text-ink transition-colors group-hover:bg-cobalt-soft group-hover:text-cobalt">
          Mở hồ sơ
          <Icon name="arrow-right" className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </span>
      </div>
    </SpotlightCard>
  );
}
