"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

export function AdminTopbar() {
  const pathname = usePathname();
  const [time, setTime] = useState("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTime(now.toTimeString().split(" ")[0]);
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Generate breadcrumbs from path
  const pathParts = pathname.split("/").filter(Boolean);
  
  return (
    <header className="bg-white h-16 border-b border-[#E2E8F0] flex items-center justify-between px-8 sticky top-0 z-10 shadow-sm">
      {/* Left: Breadcrumbs */}
      <nav className="flex items-center space-x-2 text-sm text-gray-400">
        <span>Sistem Informasi Sarpras HIMSI</span>
        {pathParts.map((part, index) => {
          const isLast = index === pathParts.length - 1;
          const displayPart = part.charAt(0).toUpperCase() + part.slice(1);
          return (
            <React.Fragment key={part}>
              <ChevronRight className="w-4 h-4" />
              <span className={isLast ? "text-gray-700 font-medium" : ""}>
                {displayPart}
              </span>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Right: Status and Clock */}
      <div className="flex items-center space-x-3 text-sm text-gray-500">
        <span className="flex items-center gap-1.5 font-medium text-green-600">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
          Admin Online
        </span>
        <span className="text-gray-300">|</span>
        <span className="font-mono font-semibold text-gray-600">{time || "00:00:00"}</span>
      </div>
    </header>
  );
}
