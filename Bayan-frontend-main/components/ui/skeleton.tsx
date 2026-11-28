import { cn } from "@/lib/utils"

interface SkeletonProps extends React.ComponentProps<"div"> {
  variant?: "default" | "text" | "image" | "circle"
}

function Skeleton({ variant = "default", className, ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "animate-pulse rounded-md bg-muted",
        variant === "text" && "h-4 w-full",
        variant === "image" && "aspect-video w-full",
        variant === "circle" && "size-12 rounded-full",
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
