"use client";

import { Banknote, BookOpenCheck, FileText, LayoutDashboard, ReceiptText, Users } from "lucide-react";
import NavbarsubWarehouse, { type MenuGroup } from "@/components/navbar/NavbarsubWarehouse";
import { useAppLanguage } from "@/utils/language";

export default function SalesNavigation({
  isMinimized,
  userRole,
}: {
  isMinimized: boolean;
  userRole?: string | null;
}) {
  const isThai = useAppLanguage() === "TH";

  const menuItems: MenuGroup[] = [
    {
      id: "overview",
      title: isThai ? "ภาพรวม" : "Overview",
      icon: LayoutDashboard,
      path: "/sales",
    },
    {
      id: "sales",
      title: isThai ? "งานขาย" : "Sales",
      icon: ReceiptText,
      children: [
        {
          label: isThai ? "รายการขาย" : "Sales",
          path: "/sales/transactions",
          icon: ReceiptText,
          matchPathPrefix: true,
        },
        {
          label: isThai ? "ลูกค้า" : "Customers",
          path: "/sales/customers",
          icon: Users,
          matchPathPrefix: true,
        },
        {
          label: isThai ? "บันทึกชำระค่างวด" : "Installment payments",
          path: "/sales/installments",
          icon: BookOpenCheck,
          matchPathPrefix: true,
        },
      ],
    },
    {
      id: "accounts-receivable",
      title: isThai ? "ลูกหนี้" : "A/R",
      icon: Banknote,
      children: [
        {
          label: isThai ? "ภาพรวม" : "Overview",
          path: "/sales/ar",
          icon: FileText,
        },
        {
          label: isThai ? "ทะเบียนลูกค้า" : "Customer registry",
          path: "/sales/ar/customers",
          icon: Users,
          matchPathPrefix: true,
        },
        {
          label: isThai ? "สัญญาผ่อนชำระ" : "Installment contracts",
          path: "/sales/ar/contracts",
          icon: BookOpenCheck,
          matchPathPrefix: true,
        },
        {
          label: isThai ? "ประวัติการชำระเงิน" : "Payment history",
          path: "/sales/ar/payments",
          icon: ReceiptText,
          matchPathPrefix: true,
        },
        {
          label: isThai ? "รายการเกินกำหนด" : "Overdue",
          path: "/sales/ar/overdue",
          icon: Banknote,
          matchPathPrefix: true,
        },
      ],
    },
  ];

  return (
    <NavbarsubWarehouse
      isMinimized={isMinimized}
      userRole={userRole}
      menuItems={menuItems}
      navLabel={isThai ? "เมนูงานขาย" : "Sales navigation"}
    />
  );
}
