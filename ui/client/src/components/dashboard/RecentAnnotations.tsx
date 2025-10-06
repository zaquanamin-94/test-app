import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface Annotation {
  id: number;
  workflowId: number;
  inputFileId: number;
  annotatedBy: number;
  reviewedBy: number | null;
  isApproved: boolean;
  createdAt: string;
  updatedAt: string;
}

interface InputFile {
  id: number;
  workflowId: number;
  filename: string;
  fileType: string;
  fileSize: number;
  fileUri: string;
  metadata: {
    rows?: number;
    columns?: number;
    files?: number;
    format?: string;
    images?: number;
    resolution?: string;
  };
}

interface Workflow {
  id: number;
  name: string;
  projectId: number;
}

const getFileIcon = (filename: string) => {
  if (filename.endsWith('.csv') || filename.endsWith('.txt')) {
    return ["description", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"];
  } else if (filename.endsWith('.zip') || filename.endsWith('.tar.gz') || filename.endsWith('.wav') || filename.endsWith('.mp3')) {
    return ["mic", "bg-green-100 text-green-500 dark:bg-green-900 dark:text-green-300"];
  } else if (filename.includes('image') || filename.endsWith('.jpg') || filename.endsWith('.png')) {
    return ["image", "bg-purple-100 text-purple-500 dark:bg-purple-900 dark:text-purple-300"];
  }
  return ["description", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"];
};

const getTimeAgo = (date: string) => {
  const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);
  
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " years ago";
  
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " months ago";
  
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " days ago";
  
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " hours ago";
  
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + " min ago";
  
  return "Just now";
};

export default function RecentAnnotations() {
  // Fetch all annotations (in a real app, we'd use pagination and filters)
  const { data: annotationsData, isLoading: isLoadingAnnotations } = useQuery({
    queryKey: ['/api/workflows/annotations'],
    queryFn: async () => {
      // In a real app, we'd fetch only recent annotations
      // Here we'll simulate by collecting annotations from multiple workflows
      const workflowsRes = await fetch('/api/workflows');
      const workflows = await workflowsRes.json();
      
      let allAnnotations: Annotation[] = [];
      for (const workflow of workflows.workflows) {
        try {
          const res = await fetch(`/api/workflows/${workflow.id}/annotations`);
          const data = await res.json();
          if (data.annotations) {
            allAnnotations = [...allAnnotations, ...data.annotations];
          }
        } catch (error) {
          console.error("Failed to fetch annotations for workflow", workflow.id);
        }
      }
      
      // Sort by creation date (newest first) and take the latest 3
      allAnnotations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return allAnnotations.slice(0, 3);
    },
    staleTime: 60 * 1000, // 1 minute
  });

  // Fetch input files
  const { data: filesData, isLoading: isLoadingFiles } = useQuery({
    queryKey: ['/api/input-files'],
    queryFn: async () => {
      const workflowsRes = await fetch('/api/workflows');
      const workflows = await workflowsRes.json();
      
      let allFiles: InputFile[] = [];
      for (const workflow of workflows.workflows) {
        try {
          const res = await fetch(`/api/workflows/${workflow.id}/input-files`);
          const data = await res.json();
          if (data.files) {
            allFiles = [...allFiles, ...data.files];
          }
        } catch (error) {
          console.error("Failed to fetch files for workflow", workflow.id);
        }
      }
      
      return allFiles;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch workflows
  const { data: workflowsData, isLoading: isLoadingWorkflows } = useQuery({
    queryKey: ['/api/workflows'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const isLoading = isLoadingAnnotations || isLoadingFiles || isLoadingWorkflows;

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
          <h2 className="text-lg font-semibold dark:text-white">Recent Annotations</h2>
          <a href="/annotation" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">View All</a>
        </div>
        <div className="p-5">
          <div className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      </div>
    );
  }

  const annotations: Annotation[] = annotationsData || [];
  const files: InputFile[] = filesData || [];
  const workflows: Workflow[] = workflowsData?.workflows || [];

  // Prepare data for rendering
  const recentAnnotations = annotations.map(annotation => {
    const file = files.find(f => f.id === annotation.inputFileId);
    const workflow = workflows.find(w => w.id === annotation.workflowId);
    
    const filename = file?.filename || "Unknown File";
    const [iconName, iconClasses] = getFileIcon(filename);
    
    const itemCount = file?.metadata?.rows || file?.metadata?.files || file?.metadata?.images || 0;
    const countLabel = file?.metadata?.rows 
      ? `${itemCount} items` 
      : file?.metadata?.files 
        ? `${itemCount} files`
        : file?.metadata?.images
          ? `${itemCount} images`
          : "Unknown count";
    
    return {
      id: annotation.id,
      name: workflow?.name || filename,
      count: countLabel,
      icon: iconName,
      iconClasses,
      time: getTimeAgo(annotation.updatedAt)
    };
  });

  if (recentAnnotations.length === 0) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
          <h2 className="text-lg font-semibold dark:text-white">Recent Annotations</h2>
          <a href="/annotation" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">View All</a>
        </div>
        <div className="p-5 flex items-center justify-center h-40">
          <p className="text-neutral-400 dark:text-neutral-500">No recent annotations found</p>
        </div>
      </div>
    );
  }

  // For demonstration, if we have no annotations yet, show some samples
  const demoAnnotations = [
    {
      id: 1,
      name: "Customer Support Transcripts",
      count: "150 items",
      icon: "description",
      iconClasses: "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300",
      time: "30 min ago"
    },
    {
      id: 2,
      name: "Voice Commands - Home Devices",
      count: "75 items",
      icon: "mic",
      iconClasses: "bg-green-100 text-green-500 dark:bg-green-900 dark:text-green-300",
      time: "2 hours ago"
    },
    {
      id: 3,
      name: "Product Classification Images",
      count: "230 items",
      icon: "image",
      iconClasses: "bg-purple-100 text-purple-500 dark:bg-purple-900 dark:text-purple-300",
      time: "Yesterday"
    }
  ];

  const displayAnnotations = recentAnnotations.length > 0 ? recentAnnotations : demoAnnotations;

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
      <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
        <h2 className="text-lg font-semibold dark:text-white">Recent Annotations</h2>
        <a href="/annotation" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">View All</a>
      </div>
      <div className="p-5">
        <div className="space-y-4">
          {displayAnnotations.map(item => (
            <div 
              key={item.id} 
              className="flex items-center justify-between p-3 rounded-lg border border-neutral-100 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-750 transition-colors"
            >
              <div className="flex items-center">
                <div className={`w-8 h-8 rounded-lg ${item.iconClasses.split(" ")[0]} ${item.iconClasses.split(" ")[1]} flex items-center justify-center mr-3`}>
                  <span className={`material-icons text-sm ${item.iconClasses.split(" ")[2]} ${item.iconClasses.split(" ")[3]}`}>{item.icon}</span>
                </div>
                <div>
                  <p className="text-sm font-medium dark:text-neutral-300">{item.name}</p>
                  <p className="text-xs text-neutral-300 dark:text-neutral-500">{item.count}</p>
                </div>
              </div>
              <div className="text-sm text-neutral-300 dark:text-neutral-500">{item.time}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
