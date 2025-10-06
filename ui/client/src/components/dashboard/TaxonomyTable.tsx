import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import TooltipButton from "@/components/ui/tooltip-button";
import { formatDistanceToNow } from "date-fns";

interface Taxonomy {
  id: number;
  name: string;
  description: string;
  dataModality: string;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

interface TaxonomyCategory {
  id: number;
  taxonomyId: number;
  name: string;
  description: string;
  parentId: number | null;
}

interface User {
  id: number;
  fullName: string;
}

export default function TaxonomyTable() {
  const { data: taxonomiesData, isLoading: isLoadingTaxonomies, error } = useQuery({
    queryKey: ['/api/taxonomies'],
    staleTime: 60 * 1000, // 1 minute
  });

  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['/api/users'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // This would be more efficient with an API that returns categories by taxonomy
  const { data: categoriesData, isLoading: isLoadingCategories } = useQuery({
    queryKey: ['/api/taxonomy-categories'],
    queryFn: async () => {
      const taxonomiesRes = await fetch('/api/taxonomies');
      const taxonomies = await taxonomiesRes.json();
      
      let allCategories: Record<number, TaxonomyCategory[]> = {};
      for (const taxonomy of taxonomies.taxonomies) {
        try {
          const res = await fetch(`/api/taxonomies/${taxonomy.id}/categories`);
          const data = await res.json();
          if (data.categories) {
            allCategories[taxonomy.id] = data.categories;
          }
        } catch (error) {
          console.error("Failed to fetch categories for taxonomy", taxonomy.id);
        }
      }
      
      return allCategories;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const isLoading = isLoadingTaxonomies || isLoadingUsers || isLoadingCategories;

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow mb-6">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
          <h2 className="text-lg font-semibold dark:text-white">Recent Taxonomies</h2>
          <a href="/taxonomy-management" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">Manage All</a>
        </div>
        <div className="p-5">
          <div className="space-y-6">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow mb-6">
        <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
          <h2 className="text-lg font-semibold dark:text-white">Recent Taxonomies</h2>
          <a href="/taxonomy-management" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">Manage All</a>
        </div>
        <div className="p-5">
          <p className="text-red-500 dark:text-red-400">Error loading taxonomies</p>
        </div>
      </div>
    );
  }

  const taxonomies: Taxonomy[] = taxonomiesData?.taxonomies || [];
  const users: User[] = usersData?.users || [];
  const categories: Record<number, TaxonomyCategory[]> = categoriesData || {};

  // Sort taxonomies by updatedAt (most recent first)
  const sortedTaxonomies = [...taxonomies].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  ).slice(0, 3); // Take only the 3 most recent

  const getUserName = (userId: number): string => {
    const user = users.find(u => u.id === userId);
    return user ? user.fullName : "Unknown User";
  };

  const getTypeIcon = (dataModality: string): [string, string] => {
    switch (dataModality) {
      case "text":
        return ["category", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"];
      case "audio":
        return ["category", "bg-green-100 text-green-500 dark:bg-green-900 dark:text-green-300"];
      case "image":
        return ["category", "bg-purple-100 text-purple-500 dark:bg-purple-900 dark:text-purple-300"];
      case "video":
        return ["category", "bg-orange-100 text-orange-500 dark:bg-orange-900 dark:text-orange-300"];
      default:
        return ["category", "bg-blue-100 text-blue-500 dark:bg-blue-900 dark:text-blue-300"];
    }
  };

  const getFormattedDate = (dateStr: string, createdBy: number): string => {
    const user = getUserName(createdBy);
    return `${user}, ${formatDistanceToNow(new Date(dateStr), { addSuffix: true })}`;
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg shadow mb-6">
      <div className="p-5 border-b border-neutral-100 dark:border-neutral-700 flex justify-between items-center">
        <h2 className="text-lg font-semibold dark:text-white">Recent Taxonomies</h2>
        <a href="/taxonomy-management" className="text-primary hover:text-primary-dark text-sm font-medium dark:text-primary-light dark:hover:text-primary">Manage All</a>
      </div>
      <div className="p-5 overflow-x-auto">
        <table className="w-full min-w-full">
          <thead>
            <tr className="text-left text-neutral-300 dark:text-neutral-400 text-sm">
              <th className="pb-3 font-medium">Name</th>
              <th className="pb-3 font-medium">Type</th>
              <th className="pb-3 font-medium">Categories</th>
              <th className="pb-3 font-medium">Created</th>
              <th className="pb-3 font-medium">Last Modified</th>
              <th className="pb-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {sortedTaxonomies.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-neutral-400 dark:text-neutral-500">
                  No taxonomies found
                </td>
              </tr>
            ) : (
              sortedTaxonomies.map((taxonomy) => {
                const [iconName, iconClasses] = getTypeIcon(taxonomy.dataModality);
                const taxonomyCategories = categories[taxonomy.id] || [];
                
                return (
                  <tr key={taxonomy.id} className="border-t border-neutral-100 dark:border-neutral-700">
                    <td className="py-3">
                      <div className="flex items-center">
                        <div className={`w-8 h-8 rounded-lg ${iconClasses.split(" ")[0]} ${iconClasses.split(" ")[1]} flex items-center justify-center mr-3`}>
                          <span className={`material-icons text-sm ${iconClasses.split(" ")[2]} ${iconClasses.split(" ")[3]}`}>{iconName}</span>
                        </div>
                        <span className="font-medium dark:text-neutral-300">{taxonomy.name}</span>
                      </div>
                    </td>
                    <td className="py-3 dark:text-neutral-300">{taxonomy.dataModality.charAt(0).toUpperCase() + taxonomy.dataModality.slice(1)}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1">
                        {taxonomyCategories.slice(0, 3).map((category) => (
                          <span 
                            key={category.id} 
                            className={`px-2 py-0.5 
                              ${taxonomy.dataModality === 'text' ? 'bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-300' : 
                                taxonomy.dataModality === 'audio' ? 'bg-green-50 text-green-700 dark:bg-green-900 dark:text-green-300' :
                                taxonomy.dataModality === 'image' ? 'bg-purple-50 text-purple-700 dark:bg-purple-900 dark:text-purple-300' :
                                'bg-orange-50 text-orange-700 dark:bg-orange-900 dark:text-orange-300'} 
                              rounded-full text-xs`}
                          >
                            {category.name}
                          </span>
                        ))}
                        {taxonomyCategories.length > 3 && (
                          <span className="px-2 py-0.5 bg-neutral-200 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-300 rounded-full text-xs">
                            +{taxonomyCategories.length - 3}
                          </span>
                        )}
                        {taxonomyCategories.length === 0 && (
                          <span className="text-neutral-300 dark:text-neutral-500 text-xs">No categories</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-neutral-300 dark:text-neutral-500">{getFormattedDate(taxonomy.createdAt, taxonomy.createdBy)}</td>
                    <td className="py-3 text-neutral-300 dark:text-neutral-500">{formatDistanceToNow(new Date(taxonomy.updatedAt), { addSuffix: true })}</td>
                    <td className="py-3">
                      <div className="flex space-x-2">
                        <TooltipButton
                          icon="edit"
                          tooltip="Edit"
                          onClick={() => {}}
                        />
                        <TooltipButton
                          icon="content_copy"
                          tooltip="Duplicate"
                          onClick={() => {}}
                        />
                        <TooltipButton
                          icon="delete"
                          tooltip="Delete"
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
      </div>
    </div>
  );
}
