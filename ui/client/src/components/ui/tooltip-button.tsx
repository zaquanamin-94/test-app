import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface TooltipButtonProps {
  icon: string;
  tooltip: string;
  onClick: () => void;
}

export default function TooltipButton({ icon, tooltip, onClick }: TooltipButtonProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button 
            className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded"
            onClick={onClick}
          >
            <span className="material-icons text-neutral-400 dark:text-neutral-500 text-sm">{icon}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
