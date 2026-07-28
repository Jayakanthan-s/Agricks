import React from "react";
import { cn } from "../../lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    isUp: boolean;
  };
  subtitle?: string;
  className?: string;
  color?: "brand" | "blue" | "purple" | "amber" | "green" | "red" | "indigo";
}

const colorMap = {
  brand: {
    bg: "bg-blue-500/10",
    text: "text-blue-600",
    border: "border-blue-500/20",
    iconBg: "bg-blue-500/10",
    iconBorder: "border-blue-500/20",
    gradient: "from-blue-500/5 to-transparent",
  },
  blue: {
    bg: "bg-blue-500/10",
    text: "text-blue-400",
    border: "border-blue-500/20",
    iconBg: "bg-blue-500/10",
    iconBorder: "border-blue-500/20",
    gradient: "from-blue-500/5 to-transparent",
  },
  purple: {
    bg: "bg-purple-500/10",
    text: "text-purple-400",
    border: "border-purple-500/20",
    iconBg: "bg-purple-500/10",
    iconBorder: "border-purple-500/20",
    gradient: "from-purple-500/5 to-transparent",
  },
  amber: {
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    border: "border-amber-500/20",
    iconBg: "bg-amber-500/10",
    iconBorder: "border-amber-500/20",
    gradient: "from-amber-500/5 to-transparent",
  },
  green: {
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    border: "border-emerald-500/20",
    iconBg: "bg-emerald-500/10",
    iconBorder: "border-emerald-500/20",
    gradient: "from-emerald-500/5 to-transparent",
  },
  red: {
    bg: "bg-red-500/10",
    text: "text-red-400",
    border: "border-red-500/20",
    iconBg: "bg-red-500/10",
    iconBorder: "border-red-500/20",
    gradient: "from-red-500/5 to-transparent",
  },
  indigo: {
    bg: "bg-indigo-500/10",
    text: "text-indigo-400",
    border: "border-indigo-500/20",
    iconBg: "bg-indigo-500/10",
    iconBorder: "border-indigo-500/20",
    gradient: "from-indigo-500/5 to-transparent",
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  icon,
  trend,
  subtitle,
  className,
  color = "brand",
}) => {
  const c = colorMap[color];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-white shadow-sm",
        "transition-all duration-300 hover:shadow-md hover:border-slate-300",
        c.border,
        className
      )}
    >
      {/* Gradient overlay */}
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-30", c.gradient)} />

      <div className="relative p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {title}
          </span>
          {icon && (
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl border",
                c.iconBg,
                c.iconBorder,
                c.text
              )}
            >
              {icon}
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div>
            <div className="text-2xl font-bold text-slate-800 tracking-tight">
              {value}
            </div>
            {subtitle && (
              <div className="text-xs text-slate-500 mt-1">{subtitle}</div>
            )}
          </div>

          {trend && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                trend.isUp
                  ? "text-emerald-600 bg-emerald-50"
                  : "text-red-600 bg-red-50"
              )}
            >
              {trend.isUp ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {Math.abs(trend.value)}%
            </div>
          )}
        </div>
      </div>
    </div>
  );
};