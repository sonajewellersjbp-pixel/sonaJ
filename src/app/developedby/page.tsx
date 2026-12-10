import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "Developed by Softmax.in | Sona Jewellers",
  description:
    "Sona Jewellers website is designed and developed by Softmax.in. Visit softmax.in and clients.softmax.in for more.",
};

export default function DevelopedByPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5D3D44] hover:text-[#B52B4B] mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Sona Jewellers
      </Link>

      <div className="rounded-3xl border border-[#E6D5CF] bg-[#FBEAE3]/45 px-6 sm:px-10 py-10 sm:py-14 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6D5CF] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B52B4B]">
          <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
          Crafted With Care
        </span>

        <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2A181D] leading-tight mt-4">
          Developed by Softmax.in
        </h1>

        <p className="text-xs sm:text-sm text-[#5D3D44] mt-4 max-w-xl mx-auto leading-relaxed">
          The Sona Jewellers website is designed, developed, and maintained by the
          team at Softmax.in. For collaborations, portfolio, and client projects,
          explore the links below.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://softmax.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-6 py-3 text-xs sm:text-sm font-semibold shadow-md transition"
          >
            Visit Softmax.in
            <ExternalLink className="w-4 h-4" />
          </a>
          <a
            href="https://clients.softmax.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-white px-6 py-3 text-xs sm:text-sm font-semibold transition"
          >
            Clients Softmax.in
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <a
          href="https://softmax.in"
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-2xl border border-[#E6D5CF] bg-white p-5 hover:border-[#B52B4B] transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B52B4B]">
            Main Website
          </p>
          <p className="font-editorial text-xl font-semibold text-[#2A181D] mt-1 group-hover:text-[#B52B4B]">
            softmax.in
          </p>
          <p className="text-xs text-[#6E4D55] mt-1">
            Agency portfolio, services, and contact details.
          </p>
        </a>

        <a
          href="https://clients.softmax.in"
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-2xl border border-[#E6D5CF] bg-white p-5 hover:border-[#B52B4B] transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B52B4B]">
            Client Portal
          </p>
          <p className="font-editorial text-xl font-semibold text-[#2A181D] mt-1 group-hover:text-[#B52B4B]">
            clients.softmax.in
          </p>
          <p className="text-xs text-[#6E4D55] mt-1">
            Client dashboard and project management portal.
          </p>
        </a>
      </div>
    </div>
  );
}