import { cn } from "@/lib/utils"

import Spinner from "@/icons/spinner"

export type ButtonVariant = "filled" | "outlined" | "tonal" | "text" | "destructive"

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: "small" | "large"
  loading?: boolean
  "data-testid"?: string
}

const baseClasses =
  "label-md rounded-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled"

// Shared with links that must look like buttons (for example "Choose options" on a product card).
export const buttonVariantClasses: Record<ButtonVariant, string> = {
  filled: "bg-action text-action-on-primary hover:bg-action-hover active:bg-action-pressed",
  outlined:
    "border border-action bg-transparent text-primary hover:bg-action-secondary-hover active:bg-action-secondary-pressed",
  tonal:
    "bg-action-secondary text-action-on-secondary hover:bg-action-secondary-hover active:bg-action-secondary-pressed",
  text: "bg-transparent text-primary hover:bg-action-secondary-hover active:bg-action-secondary-pressed",
  destructive:
    "bg-negative text-negative-on-primary hover:bg-negative-hover active:bg-negative-pressed",
}

export const buttonSizeClasses = {
  small: "px-[16px] py-[8px]",
  large: "px-[24px] py-[8px]",
}

export const buttonClasses = (variant: ButtonVariant = "filled", size: "small" | "large" = "small") =>
  cn(buttonVariantClasses[variant], buttonSizeClasses[size], baseClasses)

export function Button({
  children,
  variant = "filled",
  size = "small",
  loading = false,
  disabled = false,
  className,
  "data-testid": dataTestId,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled}
      className={cn(
        buttonClasses(variant, size),
        loading && (variant === "filled" || variant === "destructive") && "button-text-filled",
        className
      )}
      data-testid={dataTestId ?? `button-${variant}-${size}`}
      {...props}
    >
      {loading ? <Spinner /> : children}
    </button>
  )
}
