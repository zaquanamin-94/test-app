import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface Activity {
  id: number;
  userId: number | null;
  action: string;
  resourceType: string;
  resourceId: number | null;
  metadata: {
    name?: string;
  };
  createdAt: string;
}

interface User {
  id: number;
  fullName: string;
  username: string;
}

const getIconForActivityType = (action: string, resourceType: string): [string, string] => {
  const mapping: Record<string, [string, string]> = {
    "created_taxonomy": ["category", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"],
    "created_category": ["category", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"],
    "uploaded_file": ["file_upload", "bg-purple-100 text-purple-500 dark:bg-purple-900 dark:text-purple-300"],
    "annotation_completed": ["edit_note", "bg-green-100 text-green-500 dark:bg-green-900 dark:text-green-300"],
    "preprocessing_completed": ["settings_suggest", "bg-orange-100 text-orange-500 dark:bg-orange-900 dark:text-orange-300"],
    "exported_package": ["inventory_2", "bg-red-100 text-red-500 dark:bg-red-900 dark:text-red-300"],
    "default": ["notifications", "bg-neutral-100 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-300"]
  };

  const key = action.includes("created") && resourceType === "taxonomy" 
    ? "created_taxonomy"
    : action.includes("created") && resourceType === "taxonomyCategory"
    ? "created_category"
    : action.includes("uploaded") || action === "uploaded"
    ? "uploaded_file"
    : action.includes("annotated") || action === "completed_annotation"
    ? "annotation_completed"
    : action.includes("preprocessing") || action === "completed_preprocessing"
    ? "preprocessing_completed"
    : action.includes("exported") || action === "exported"
    ? "exported_package"
    : "default";

  return mapping[key] || mapping.default;
};

const getTimeFormat = (dateStr: string): string => {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  // Less than a day
  if (diff < 24 * 60 * 60 * 1000) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  
  // Less than 2 days
  if (diff < 2 * 24 * 60 * 60 * 1000) {
    return `Yesterday, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  
  // More than 2 days ago
  return `${diff < 7 * 24 * 60 * 60 * 1000 ? Math.floor(diff / (24 * 60 * 60 * 1000)) : date.toLocaleDateString([], { month: 'short', day: 'numeric' })} days ago`;
};

export default function RecentActivity() {
  const { data: activitiesData, isLoading, error } = useQuery({
    queryKey: ['/api/activities?limit=5'],
    staleTime: 60 * 1000, // 1 minute
  });

  const { data: usersData } = useQuery({
    queryKey: ['/api/users'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
          <h2 className="text-lg font-semibold dark:text-white">Recent Activity</h2>
        </div>
        <div className="p-5">
          <div className="space-y-6">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
          <h2 className="text-lg font-semibold dark:text-white">Recent Activity</h2>
        </div>
        <div className="p-5">
          <p className="text-red-500 dark:text-red-400">Error loading activities</p>
        </div>
      </div>
    );
  }

  const activities: Activity[] = activitiesData?.activities || [];
  const users: User[] = usersData?.users || [];

  const getUserName = (userId: number | null): string => {
    if (!userId) return "System";
    const user = users.find(u => u.id === userId);
    return user ? user.fullName : "Unknown User";
  };

  const getActivityDescription = (activity: Activity): React.ReactNode => {
    const userName = getUserName(activity.userId);
    const resourceName = activity.metadata?.name || "";
    
    switch (activity.action) {
      case "created":
        return (
          <>
            <span className="font-medium">{userName}</span> created a new {activity.resourceType === "taxonomyCategory" ? "category" : activity.resourceType} for{" "}
            <span className="font-medium">{resourceName}</span>
          </>
        );
      case "uploaded":
        return (
          <>
            <span className="font-medium">{userName}</span> uploaded new raw data for{" "}
            <span className="font-medium">{resourceName}</span>
          </>
        );
      case "annotated":
      case "completed_annotation":
        return (
          <>
            <span className="font-medium">{userName}</span> completed annotation of{" "}
            <span className="font-medium">{resourceName || "Batch #45"}</span>
          </>
        );
      case "completed_preprocessing":
        return (
          <>
            <span className="font-medium">{userName}</span> completed preprocessing for{" "}
            <span className="font-medium">{resourceName}</span>
          </>
        );
      case "exported":
        return (
          <>
            <span className="font-medium">{userName}</span> exported and packaged{" "}
            <span className="font-medium">{resourceName}</span>
          </>
        );
      default:
        return (
          <>
            <span className="font-medium">{userName}</span> {activity.action} {activity.resourceType}{" "}
            {resourceName && <span className="font-medium">{resourceName}</span>}
          </>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
      <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
        <h2 className="text-lg font-semibold dark:text-white">Recent Activity</h2>
      </div>
      <div className="p-5 h-[350px] overflow-y-auto no-scrollbar">
        <div className="space-y-5">
          {activities.length === 0 ? (
            <p className="text-center text-neutral-400 dark:text-neutral-500 py-6">No recent activities</p>
          ) : (
            activities.map((activity, index) => {
              const [iconName, iconClasses] = getIconForActivityType(activity.action, activity.resourceType);
              const showConnector = index < activities.length - 1;
              
              return (
                <div key={activity.id} className="flex">
                  <div className="mr-4 relative">
                    <div className={`w-9 h-9 rounded-full ${iconClasses.split(" ")[0]} ${iconClasses.split(" ")[1]} flex items-center justify-center`}>
                      <span className={`material-icons text-sm ${iconClasses.split(" ")[2]} ${iconClasses.split(" ")[3]}`}>{iconName}</span>
                    </div>
                    {showConnector && (
                      <div className="absolute top-9 bottom-0 left-1/2 w-0.5 -ml-px bg-neutral-100 dark:bg-neutral-700"></div>
                    )}
                  </div>
                  <div className={`flex-1 ${showConnector ? "pb-5" : ""}`}>
                    <p className="text-sm dark:text-neutral-300">
                      {getActivityDescription(activity)}
                    </p>
                    <p className="text-xs text-neutral-300 dark:text-neutral-500 mt-1">
                      {getTimeFormat(activity.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
