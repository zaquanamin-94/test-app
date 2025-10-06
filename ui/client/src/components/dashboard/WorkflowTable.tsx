import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import TooltipButton from "@/components/ui/tooltip-button";
import ProgressWithText from "@/components/ui/progress-with-text";

interface Workflow {
  id: number;
  name: string;
  projectId: number;
  status: string;
  progress: number;
  updatedAt: string;
}

interface Project {
  id: number;
  name: string;
}

const getStatusBadgeClass = (status: string) => {
  switch (status) {
    case "active":
      return "bg-green-50 text-green-700 dark:bg-green-900 dark:text-green-300";
    case "processing":
      return "bg-orange-50 text-orange-700 dark:bg-orange-900 dark:text-orange-300";
    case "annotation":
      return "bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-300";
    case "validation":
      return "bg-purple-50 text-purple-700 dark:bg-purple-900 dark:text-purple-300";
    case "completed":
      return "bg-gray-50 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
    case "error":
      return "bg-red-50 text-red-700 dark:bg-red-900 dark:text-red-300";
    default:
      return "bg-gray-50 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
  }
};

const getFormattedDate = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (date.toDateString() === now.toDateString()) {
    return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } else if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } else {
    return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  }
};

export default function WorkflowTable() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['/api/workflows'],
    staleTime: 60 * 1000, // 1 minute
  });

  const { data: projectsData } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="lg:col-span-2 bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
          <h2 className="text-lg font-semibold dark:text-white">Active Workflows</h2>
        </div>
        <div className="p-5">
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="lg:col-span-2 bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
          <h2 className="text-lg font-semibold dark:text-white">Active Workflows</h2>
        </div>
        <div className="p-5">
          <p className="text-red-500 dark:text-red-400">Error loading workflows</p>
        </div>
      </div>
    );
  }

  const workflows: Workflow[] = data?.workflows || [];
  const projects: Project[] = projectsData?.projects || [];
  
  // Filter active workflows (not completed or error)
  const activeWorkflows = workflows.filter(
    (workflow) => workflow.status !== "completed" && workflow.status !== "error"
  ).slice(0, 5);

  const getProjectName = (projectId: number) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.name : "Unknown Project";
  };

  const getWorkflowIconClass = (workflow: Workflow) => {
    const mapping: Record<string, [string, string]> = {
      "text": ["article", "text-blue-500"],
      "audio": ["mic", "text-purple-500"],
      "image": ["image", "text-green-500"],
      "video": ["videocam", "text-red-500"]
    };

    const project = projects.find(p => p.id === workflow.projectId);
    if (!project) return ["article", "text-blue-500"];

    const dataModality = (project as any).dataModality || "text";
    return mapping[dataModality] || ["article", "text-blue-500"];
  };

  return (
    <div className="lg:col-span-2 bg-white dark:bg-neutral-800 rounded-lg shadow">
      <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
        <h2 className="text-lg font-semibold dark:text-white">Active Workflows</h2>
      </div>
      <div className="p-5 overflow-x-auto">
        <table className="w-full min-w-full">
          <thead>
            <tr className="text-left text-neutral-300 dark:text-neutral-400 text-sm">
              <th className="pb-3 font-medium">Workflow Name</th>
              <th className="pb-3 font-medium">Status</th>
              <th className="pb-3 font-medium">Progress</th>
              <th className="pb-3 font-medium">Last Update</th>
              <th className="pb-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {activeWorkflows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-neutral-400 dark:text-neutral-500">
                  No active workflows found
                </td>
              </tr>
            ) : (
              activeWorkflows.map((workflow) => {
                const [iconName, iconClass] = getWorkflowIconClass(workflow);
                return (
                  <tr key={workflow.id} className="border-t border-neutral-100 dark:border-neutral-700">
                    <td className="py-3">
                      <div className="flex items-center">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-3">
                          <span className={`material-icons text-sm ${iconClass}`}>{iconName}</span>
                        </div>
                        <div>
                          <p className="font-medium text-neutral-500 dark:text-neutral-300">{workflow.name}</p>
                          <p className="text-xs text-neutral-300 dark:text-neutral-500">{getProjectName(workflow.projectId)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeClass(workflow.status)}`}>
                        {workflow.status.charAt(0).toUpperCase() + workflow.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-3">
                      <ProgressWithText progress={workflow.progress} />
                    </td>
                    <td className="py-3 text-neutral-300 dark:text-neutral-500">{getFormattedDate(workflow.updatedAt)}</td>
                    <td className="py-3">
                      <div className="flex space-x-2">
                        <TooltipButton
                          icon="visibility"
                          tooltip="View Details"
                          onClick={() => {}}
                        />
                        <TooltipButton
                          icon="edit"
                          tooltip="Edit"
                          onClick={() => {}}
                        />
                        <TooltipButton
                          icon="more_vert"
                          tooltip="More"
                          onClick={() => {}}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        <div className="mt-4 text-center">
          <a href="/workflows" className="text-primary dark:text-primary-light hover:text-primary-dark dark:hover:text-primary text-sm font-medium">View All Workflows</a>
        </div>
      </div>
    </div>
  );
}
