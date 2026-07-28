import React from "react";
import { cn } from "../../lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  variant?: "default" | "glass" | "bordered";
  onClick?: () => void;
}

const paddings = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

const variants = {
  default: "bg-white border border-slate-200 shadow-sm",
  glass: "bg-white/80 backdrop-blur-sm border border-slate-200/70 shadow-md",
  bordered: "bg-transparent border border-slate-200",
};

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hover = false,
  padding = "md",
  variant = "default",
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-2xl transition-all duration-300",
        variants[variant],
        paddings[padding],
        hover && "hover:bg-slate-50 hover:border-slate-300 hover:shadow-md cursor-pointer",
        onClick && "cursor-pointer",
        className
      )}
    >
      {children}
    </div>
  );
};

// Card sub-components
export const CardHeader: React.FC<{
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}> = ({ children, className, action }) => {
  return (
    <div className={cn("flex items-center justify-between mb-4", className)}>
      <div className="flex-1">{children}</div>
      {action && <div className="flex-shrink-0 ml-4">{action}</div>}
    </div>
  );
};

export const CardTitle: React.FC<{
  children: React.ReactNode;
  className?: string;
  subtitle?: string;
}> = ({ children, className, subtitle }) => {
  return (
    <div>
      <h3 className={cn("text-base font-semibold text-slate-800", className)}>
        {children}
      </h3>
      {subtitle && (
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      )}
    </div>
  );
};

export const CardContent: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  return <div className={cn("", className)}>{children}</div>;
};

export const CardFooter: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  return (
    <div
      className={cn(
        "flex items-center justify-between mt-4 pt-4 border-t border-slate-200",
        className
      )}
    >
      {children}
    </div>
  );
};