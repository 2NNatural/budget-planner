import { cn } from "@/lib/cn";

export function Badge({
  children,
  variant = "default",
}: {
  children: React.ReactNode;
  variant?: "default" | "subscription" | "transfer" | "type";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        variant === "default" && "bg-muted text-muted-foreground",
        variant === "subscription" && "bg-purple-100 text-purple-700",
        variant === "transfer" && "bg-slate-200 text-slate-700",
        variant === "type" && "bg-blue-50 text-blue-700",
      )}
    >
      {children}
    </span>
  );
}
