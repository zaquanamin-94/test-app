import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: number | string;
  icon: string;
  iconBgClass: string;
  iconColorClass: string;
  trend: "up" | "down" | "none";
  trendValue?: string;
  trendText?: string;
}

export default function StatsCard({
  title,
  value,
  icon,
  iconBgClass,
  iconColorClass,
  trend,
  trendValue = "",
  trendText = ""
}: StatsCardProps) {
  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg shadow p-5">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm text-neutral-300 dark:text-neutral-400 font-medium">{title}</p>
          <h3 className="text-2xl font-semibold mt-1 text-neutral-500 dark:text-neutral-200">{value}</h3>
        </div>
        <div className={cn("p-3 rounded-lg", iconBgClass)}>
          <span className={cn("material-icons", iconColorClass)}>{icon}</span>
        </div>
      </div>
      {trend !== "none" && (
        <div className="flex items-center mt-3">
          <span className={cn(
            "material-icons text-sm",
            trend === "up" ? "text-success" : "text-error"
          )}>
            {trend === "up" ? "trending_up" : "trending_down"}
          </span>
          <span className={cn(
            "text-sm ml-1",
            trend === "up" ? "text-success" : "text-error"
          )}>
            {trendValue}
          </span>
          <span className="text-xs text-neutral-300 dark:text-neutral-400 ml-1">{trendText}</span>
        </div>
      )}
    </div>
  );
}
