import { CurrencyCode } from "@/types";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateFromINR: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: {
    code: "INR",
    symbol: "₹",
    label: "INR (₹)",
    rateFromINR: 1,
    locale: "en-IN",
  },
  USD: {
    code: "USD",
    symbol: "$",
    label: "USD ($)",
    rateFromINR: 0.0119,
    locale: "en-US",
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    label: "GBP (£)",
    rateFromINR: 0.0094,
    locale: "en-GB",
  },
  AED: {
    code: "AED",
    symbol: "AED",
    label: "AED",
    rateFromINR: 0.0437,
    locale: "en-AE",
  },
};

export function formatPrice(amountINR: number, currency: CurrencyCode = "INR"): string {
  const cfg = CURRENCIES[currency];
  const converted = amountINR * cfg.rateFromINR;

  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Math.round(converted));
  }

  return new Intl.NumberFormat(cfg.locale, {
    style: "currency",
    currency: cfg.code,
    minimumFractionDigits: currency === "AED" ? 0 : 2,
    maximumFractionDigits: currency === "AED" ? 0 : 2,
  }).format(converted);
}
