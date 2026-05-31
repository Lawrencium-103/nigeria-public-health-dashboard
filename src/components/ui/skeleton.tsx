function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={`bg-gray-200 animate-pulse rounded-md ${className || ''}`}
      {...props}
    />
  )
}

export { Skeleton }
