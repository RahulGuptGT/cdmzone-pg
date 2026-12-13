export type CheckoutThemeId =
  | "classic_blue"
  | "dark_modern"
  | "glass_blue"
  | "emerald_luxe"
  | "modern_slate";

export interface CheckoutThemeConfig {
  id: CheckoutThemeId;
  name: string;
  description: string;
  headerClass: string;
  containerClass: string;
  usePrimaryColor: boolean;
}

export const CHECKOUT_THEMES: Record<CheckoutThemeId, CheckoutThemeConfig> = {
  classic_blue: {
    id: "classic_blue",
    name: "Classic Blue",
    description: "Crisp Razorpay-style brand header with clean light cards",
    headerClass: "text-white",
    containerClass: "bg-slate-50",
    usePrimaryColor: true,
  },
  dark_modern: {
    id: "dark_modern",
    name: "Dark Modern",
    description: "Sleek obsidian header with gold trust accents",
    headerClass: "bg-slate-950 text-amber-50",
    containerClass: "bg-slate-100",
    usePrimaryColor: false,
  },
  glass_blue: {
    id: "glass_blue",
    name: "Glass Blue",
    description: "Vibrant gradient header with frosted glass summary",
    headerClass: "bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 text-white",
    containerClass: "bg-blue-50/40",
    usePrimaryColor: false,
  },
  emerald_luxe: {
    id: "emerald_luxe",
    name: "Emerald Luxe",
    description: "Rich emerald green fintech header for high-trust brands",
    headerClass: "bg-gradient-to-r from-emerald-700 to-teal-600 text-white",
    containerClass: "bg-emerald-50/30",
    usePrimaryColor: false,
  },
  modern_slate: {
    id: "modern_slate",
    name: "Modern Slate",
    description: "Minimalist charcoal-slate enterprise checkout",
    headerClass: "bg-gradient-to-r from-slate-800 to-slate-700 text-white",
    containerClass: "bg-slate-50",
    usePrimaryColor: false,
  },
};
