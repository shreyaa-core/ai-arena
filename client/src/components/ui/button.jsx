import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../utils/cn.js";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold cursor-pointer transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:translate-y-[1px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border border-emerald-300/50 border-b-4 border-b-emerald-900 hover:brightness-110 shadow-[0_6px_16px_rgba(16,185,129,0.28)]",
        destructive:
          "bg-gradient-to-b from-red-500 to-red-700 text-white border border-red-300/40 border-b-4 border-b-red-950 hover:brightness-110",
        outline:
          "border-2 border-amber-600/60 border-b-4 border-b-amber-900 bg-[#2A1D13]/90 text-amber-100 hover:border-amber-400 hover:bg-[#3A281A]",
        secondary:
          "border border-amber-700/50 bg-[#2C1F14] text-amber-100 hover:border-amber-500 hover:bg-[#3A281A]",
        ghost: "text-amber-200/85 hover:bg-amber-900/30 hover:text-amber-50",
        link: "text-amber-400 underline-offset-4 hover:underline",
        hero: "bg-gradient-to-b from-amber-400 via-amber-500 to-orange-600 text-[#1B1006] font-bold border border-amber-200/70 border-b-4 border-b-amber-900 shadow-[0_8px_24px_rgba(245,158,11,0.42)] hover:brightness-110",
        subtle: "border border-amber-800/50 bg-[#1F160F] text-amber-100 hover:border-amber-500/60 hover:bg-[#2C1F14]",
      },
      size: {
        default: "h-10 px-4 py-2 text-sm",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const Button = React.forwardRef(function Button(
  { className, variant, size, asChild = false, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  );
});

export { Button, buttonVariants };
