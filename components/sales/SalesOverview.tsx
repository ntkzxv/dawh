"use client";

import Link from "next/link";
import { useCallback } from "react";
import { ArrowRight, FilePlus2, ReceiptText, Search, Users } from "lucide-react";
import SalesPageFrame from "@/components/sales/SalesPageFrame";
import { Card, LinkButton, SalesActionSkeleton } from "@/components/sales/SalesUi";
import { dataTableFrameClassName } from "@/components/common/DataTable";
import { baht, typeLabel } from "@/components/sales/SalesTransactionsPage";
import { SkeletonBox } from "@/components/loading_screen/SkeletonLoading";
import { useRemote } from "@/components/warehouse/Ui";
import { salesApi } from "@/lib/api/sales";
import { useTheme } from "@/context/ThemeContext";
import { useAppLanguage } from "@/utils/language";
import { Notice } from "@/components/warehouse/Ui";

export default function SalesOverview() {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const isThai = useAppLanguage() === "TH";
  const { data, loading, error } = useRemote(useCallback((signal: AbortSignal) => salesApi.arOverview(signal), []));
  const waitingForData = loading && !data;
  const { data: recent, loading: recentLoading } = useRemote(useCallback((signal: AbortSignal) => salesApi.recentSales(signal), []));
  const muted = "text-[var(--text-muted)]";

  return (
    <SalesPageFrame titleEn="Sales & Customer Receivables" titleTh="การขายและลูกหนี้ลูกค้า">
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className={`max-w-xl text-sm ${muted}`}>
          {isThai
            ? "พื้นที่สำหรับรายการขาย ข้อมูลลูกค้า และยอดที่ลูกค้าค้างชำระ"
            : "A starting point for sales, customer records, and outstanding receivables."}
        </p>
        {waitingForData ? <SalesActionSkeleton className="w-40" /> : <LinkButton href="/sales/transactions/new" icon={<FilePlus2 size={14} aria-hidden="true" />}>
          {isThai ? "บันทึกการขาย" : "Record a sale"}
        </LinkButton>}
      </div>

      <section aria-label={isThai ? "สรุปข้อมูลการขาย" : "Sales summary"} className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: ReceiptText, label: isThai ? "สัญญาผ่อนที่เปิดอยู่" : "Open contracts", value: data && String(data.open_contracts) },
          { icon: Users, label: isThai ? "ลูกค้า" : "Customers", value: data && String(data.customers) },
          { icon: Search, label: isThai ? "ยอดค้างชำระ" : "Outstanding", value: data && baht(data.outstanding) },
        ].map(({ icon: Icon, label, value }) => (
          <article key={label} className={`space-y-4 p-5 ${dataTableFrameClassName(isLight)}`}>
            <div className="flex items-center justify-between">
              <span className={`text-sm font-semibold ${muted}`}>{label}</span>
              <Icon size={17} className={muted} />
            </div>
            {waitingForData ? (
              <SkeletonBox className="h-8 w-32" />
            ) : (
              <p className="font-mono text-2xl font-bold">{value ?? "—"}</p>
            )}
          </article>
        ))}
      </section>

      <Card
        title={isThai ? "รายการขายล่าสุด" : "Recent sales"}
        actions={
          waitingForData ? <SkeletonBox className="h-4 w-24 rounded-md" /> : <Link href="/sales/transactions" className={`inline-flex items-center gap-1.5 text-xs font-medium transition hover:underline ${muted}`}>
            {isThai ? "ดูรายการทั้งหมด" : "View all"}
            <ArrowRight size={14} />
          </Link>
        }
      >
        {recentLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => <SkeletonBox key={i} className="h-9 w-full" />)}
          </div>
        ) : recent?.length ? (
          <ul className="divide-y divide-[var(--toolbar-control-border)] text-sm">
            {recent.map((sale) => (
              <li key={sale.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{sale.customer_name}</p>
                  <p className={`text-xs ${muted}`}>
                    <span className="font-mono">{String(sale.sold_on).slice(0, 10)}</span> · <span className="font-mono">{sale.record_no}</span> · {typeLabel(sale.sale_type, isThai)}
                  </p>
                </div>
                <span className="font-mono font-semibold">{baht(sale.total_amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center">
            <ReceiptText size={36} className="text-zinc-400 opacity-60" />
            <p className="text-sm font-medium">{isThai ? "ยังไม่มีรายการขาย" : "No sales yet"}</p>
          </div>
        )}
      </Card>
    </SalesPageFrame>
  );
}
