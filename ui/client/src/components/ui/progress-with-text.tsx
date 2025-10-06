import React from "react";
import { Progress } from "@/components/ui/progress";

interface ProgressWithTextProps {
  progress: number;
  color?: 'primary' | 'success' | 'warning' | 'danger';
}

export default function ProgressWithText({ progress, color = 'primary' }: ProgressWithTextProps) {
  // Map color prop to Tailwind classes
  const colorClass =
    color === 'success' ? 'bg-green-500' :
    color === 'warning' ? 'bg-yellow-500' :
    color === 'danger' ? 'bg-red-500' :
    'bg-primary dark:bg-primary-light';

  return (
    <div className="flex items-center">
      <div className="w-full bg-neutral-100 dark:bg-neutral-700 rounded-full h-2 mr-2 overflow-hidden">
        <div 
          className={`${colorClass} h-full rounded-full`} 
          style={{ width: `${progress}%` }}
        ></div>
      </div>
      <span className="text-xs font-medium dark:text-neutral-300">{progress}%</span>
    </div>
  );
}
