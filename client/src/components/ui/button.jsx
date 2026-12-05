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
          "bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border border-emerald-300/40 border-b-4 border-b-emerald-950 hover:brightness-110 shadow-[0_6px_16px_rgba(34,197,94,0.28)]",
        destructive:
          "bg-gradient-to-b from-red-500 to-red-700 text-white border border-red-300/40 border-b-4 border-b-red-950 hover:brightness-110",
        outline:
          "border-2 border-slate-600/80 border-b-4 border-b-slate-900 bg-[#151D28]/90 text-slate-100 hover:border-amber-400 hover:bg-[#1E293B]",
        secondary:
          "border border-slate-700 bg-[#1B2432] text-slate-100 hover:border-amber-500 hover:bg-[#243144]",
        ghost: "text-slate-300 hover:bg-slate-800/80 hover:text-amber-300",
        link: "text-amber-400 underline-offset-4 hover:underline",
        hero: "bg-gradient-to-b from-amber-400 via-amber-500 to-orange-600 text-[#0B1017] font-bold border border-amber-200/75 border-b-4 border-b-amber-900 shadow-[0_8px_24px_rgba(245,158,11,0.45)] hover:brightness-110",
        subtle: "border border-slate-700/70 bg-[#131B26] text-slate-100 hover:border-amber-500/60 hover:bg-[#1E293B]",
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
