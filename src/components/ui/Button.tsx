"use client";

import * as React from "react";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "success"
  | "error"
  | "warning"
  | "neutral"
  | "disabled"
  | "primary-outline"
  | "accent-outline"
  | "success-outline"
  | "error-outline"
  | "warning-outline"
  | "disabled-outline";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-[13px]",
  lg: "h-10 px-4 text-sm",
};

const variantStyles: Record<ButtonVariant, string> = {
  // Solid variants — flat minimalist with Kabiru brand tokens
  primary:
    "border-transparent bg-primary-default text-white hover:bg-primary-hover active:brightness-95",
  accent:
    "border-transparent bg-accent-default text-white hover:bg-accent-hover active:brightness-95",
  success:
    "border-transparent bg-success-default text-white hover:bg-success-hover active:brightness-95",
  error:
    "border-transparent bg-error-default text-white hover:bg-error-hover active:brightness-95",
  warning:
    "border-transparent bg-warning-default text-white hover:bg-warning-hover active:brightness-95",
  neutral:
    "border-[#D5DBE3] bg-white text-[#3A3F48] hover:border-[#BABEC6] hover:bg-[#F5F7FA] active:bg-[#ECEFF4]",
  disabled:
    "border-transparent bg-disabled-default text-white cursor-not-allowed opacity-60",

  // Outline variants — 1px hairline border on clean white surface
  "primary-outline":
    "border-primary-default/40 bg-white text-primary-default hover:border-primary-default/75 hover:bg-[#F0F7FC] active:bg-[#E2F0FA]",
  "accent-outline":
    "border-accent-default/55 bg-white text-accent-hover hover:border-accent-default hover:bg-[#FFFBEB] active:bg-[#FEF3C7]",
  "success-outline":
    "border-success-default/45 bg-white text-success-hover hover:border-success-default hover:bg-[#ECFDF5] active:bg-[#D1FAE5]",
  "error-outline":
    "border-error-default/40 bg-white text-error-default hover:border-error-default/75 hover:bg-[#FEF2F2] active:bg-[#FEE2E2]",
  "warning-outline":
    "border-warning-default/45 bg-white text-warning-default hover:border-warning-default hover:bg-[#FFF7ED] active:bg-[#FFEDD5]",
  "disabled-outline":
    "border-disabled-default/40 bg-[#F9FAFB] text-disabled-default cursor-not-allowed opacity-60",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled = false,
      className = "",
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || variant === "disabled" || variant === "disabled-outline";

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={[
          "box-border inline-flex cursor-pointer items-center justify-center gap-2",
          "rounded-lg border font-sans font-medium leading-none tracking-[-0.005em]",
          "transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:outline-offset-2",
          "focus-visible:outline-primary-default",
          "disabled:pointer-events-none disabled:opacity-50",
          "whitespace-nowrap",
          sizeStyles[size],
          fullWidth ? "w-full" : "w-fit",
          variantStyles[variant],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {leftIcon && <span className="inline-flex shrink-0 items-center justify-center">{leftIcon}</span>}
        <span className="text-center">{children}</span>
        {rightIcon && <span className="inline-flex shrink-0 items-center justify-center">{rightIcon}</span>}
      </button>
    );
  },
);

Button.displayName = "Button";
