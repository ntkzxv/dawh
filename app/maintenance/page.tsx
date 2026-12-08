"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAppLanguage } from "@/utils/language";
import { DAWH_LONGNOSPACE_DATA_URI, getDawhLogo } from "@/config/brand";
import { useTheme } from "@/context/ThemeContext";
import { useLoading } from "@/components/loading_screen";

export default function SystemMaintenancePage() {
  const { navigateWithLoading } = useLoading();
  const searchParams = useSearchParams();
  const moduleParam = searchParams.get("module");
  const maintenanceReason = searchParams.get("reason");
  const appLang = useAppLanguage();
  const isThai = appLang === "TH";
  const { theme } = useTheme();
  const isLight = theme === "light";
  const handleWorkspaceLink = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigateWithLoading("/workspace");
  };

  const getModuleName = () => {
    if (!moduleParam) return isThai ? "ระบบพื้นที่ทำงาน" : "System Platform";
    switch (moduleParam) {
      case "warehouse":
        return isThai ? "จัดการคลังสินค้า" : "Warehouse ERP";
      case "datacenter":
        return isThai ? "สัญญาเช่าซื้อ" : "HP Datacenter";
      case "employee":
        return isThai ? "จัดการพนักงาน" : "Employee Management";
      case "reports":
        return isThai ? "รายงานและตรวจสอบ" : "Reports & Auditing";
      case "sales":
        return isThai ? "การขาย" : "Sales";
      default:
        return moduleParam.toUpperCase();
    }
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="maintenance-page"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        className={`relative min-h-screen w-full flex flex-col justify-between items-center overflow-x-hidden overflow-y-auto transition-colors duration-300 ${
          isLight
            ? "bg-[#F8FAFC] text-[#222222] selection:bg-slate-900 selection:text-white"
            : "bg-[#222222] text-white selection:bg-white/20 selection:text-white"
        }`}
        style={{ fontFamily: "var(--font-prompt), sans-serif" }}
      >
        <div className="absolute inset-0 flex flex-col pointer-events-none z-0 select-none">
          <div
            className={`w-full h-[52%] relative overflow-hidden transition-colors duration-300 ${
              isLight ? "bg-[#F1F5F9]" : "bg-[#222222]"
            }`}
          >
            <div className="absolute inset-0 pointer-events-none select-none">
              <div className="absolute -top-4 -left-24 sm:-left-36 md:-left-48 h-1/2 aspect-[1580/528] relative">
                <div
                  className="w-full h-full transition-colors duration-300"
                  style={{
                    backgroundColor: isLight ? "#FFFFFF" : "var(--cards)",
                    WebkitMaskImage: `url("${DAWH_LONGNOSPACE_DATA_URI}")`,
                    maskImage: `url("${DAWH_LONGNOSPACE_DATA_URI}")`,
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                    transform: "rotate(-180deg)",
                  }}
                />
                <div
                  className={`absolute top-[61.2%] h-[150vh] left-[76.2%] w-[7%] transition-colors duration-300 ${
                    isLight ? "bg-[#FFFFFF]" : "bg-[var(--cards)]"
                  }`}
                />
              </div>
            </div>
          </div>
          <div
            className={`w-full flex-1 relative overflow-hidden transition-colors duration-300 ${
              isLight ? "bg-[#FFFFFF]" : "bg-[var(--cards)]"
            }`}
          >
            <div
              className="absolute bottom-0 right-0 h-full w-full pointer-events-none select-none transition-colors duration-300"
              style={{
                backgroundColor: isLight ? "#F1F5F9" : "#222222",
                WebkitMaskImage: `url("${DAWH_LONGNOSPACE_DATA_URI}")`,
                maskImage: `url("${DAWH_LONGNOSPACE_DATA_URI}")`,
                WebkitMaskSize: "contain",
                maskSize: "contain",
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "right bottom",
                maskPosition: "right bottom",
              }}
            />
          </div>
        </div>

        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
          className="relative z-10 w-full h-[84px] px-4 sm:px-6 md:px-8 py-6 flex flex-row items-center shrink-0 box-border"
        >
          <Link
            href="/workspace"
            onClick={handleWorkspaceLink}
            className="flex items-center cursor-pointer hover:opacity-85 transition-opacity select-none"
            title="DAWH Workspace"
          >
            <img
              src={getDawhLogo(theme, "horizontal")}
              alt="DAWH Logo"
              className="h-[42px] sm:h-[48px] w-auto object-contain select-none"
              draggable={false}
            />
          </Link>
        </motion.header>

        <main className="relative z-10 w-full max-w-[1440px] flex-1 flex flex-col justify-center items-center px-4 sm:px-10 py-6 box-border">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -18 }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            className={`box-border w-full max-w-[580px] flex flex-col items-center p-8 sm:p-12 gap-6 sm:gap-8 rounded-[20px] backdrop-blur-md transition-colors duration-300 ${
              isLight
                ? "bg-white/95 border border-[#E4E4E7] shadow-[0px_12px_32px_rgba(0,0,0,0.06)]"
                : "bg-[var(--cards)]/95 border border-[#444444] shadow-[0px_12px_32px_rgba(0,0,0,0.25)]"
            }`}
          >
            {/* countdown-wrapper with staggered transition */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1, ease: [0.4, 0, 0.2, 1] }}
              className="flex flex-col items-center gap-3 w-full text-center"
            >
              {/* heading */}
              <h1
                className={`font-bold text-[24px] sm:text-[32px] leading-[120%] text-center ${isLight ? "text-[#222222]" : "text-white"}`}
                style={{ fontFamily: "var(--font-outfit), sans-serif" }}
              >
                {isThai ? `${getModuleName()} ปิดปรับปรุง` : `${getModuleName()} Under Maintenance`}
              </h1>

              {/* subtext */}
              <p
                className={`font-normal text-[14px] sm:text-[15px] leading-[150%] text-center max-w-[484px] ${isLight ? "text-[#52525B]" : "text-[#E4E4E7]"}`}
                style={{ fontFamily: "var(--font-prompt)" }}
              >
                {maintenanceReason ||
                  (isThai ? "ขณะนี้ระบบอยู่ระหว่างการปิดปรับปรุง กรุณาลองใหม่อีกครั้งภายหลัง" : "This module is currently under maintenance. Please check back later.")}
              </p>
            </motion.div>

            {/* actions */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25, ease: [0.4, 0, 0.2, 1] }}
              className="w-full max-w-[484px] flex flex-col items-center pt-2"
            >
              {/* btn-primary with hover/tap scale effects */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className="w-full sm:w-[228px]"
              >
                <Link
                  href="/workspace"
                  onClick={handleWorkspaceLink}
                  className="w-full h-[42px] flex flex-row justify-center items-center px-6 py-3 rounded-[8px] border border-[#444444] bg-[#383838] hover:bg-white hover:text-zinc-950 transition-all text-[#F4F4F5] font-bold text-[14px] leading-[18px] select-none text-center block"
                  style={{ fontFamily: "var(--font-prompt)" }}
                >
                  {isThai ? "กลับสู่หน้าพื้นที่ทำงาน" : "Return to Workspace"}
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>
        </main>

        {/* FOOTER: matching Figma CSS */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.35, ease: [0.4, 0, 0.2, 1] }}
          className="w-full flex flex-row justify-center items-center px-6 py-6 border-t border-[#444444]"
          style={{ height: "80px" }}
        >
          <span
            className={`font-normal text-[12px] leading-[16px] text-center ${isLight ? "text-[#52525B]" : "text-[#E4E4E7]"}`}
            style={{ fontFamily: "var(--font-prompt)" }}
          >
            {isThai
              ? "dawh Enterprise Platform © 2026."
              : "dawh Platform © 2026."}
          </span>
        </motion.footer>
      </motion.div>
    </AnimatePresence>
  );
}
