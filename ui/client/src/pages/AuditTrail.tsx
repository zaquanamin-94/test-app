import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

interface Activity {
  id: number;
  type: string;
  description: string;
  userId: number;
  timestamp: string;
  metadata: any;
}

export default function AuditTrail() {
  const [activityFilter, setActivityFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  
  // Static empty data instead of API calls
  const activities: Activity[] = [];
  const isLoading = false;
  
  // Filter activities
  const filteredActivities = activities
    .filter(activity => 
      activityFilter === "all" || activity.type === activityFilter
    )
    .filter(activity => 
      searchTerm === "" || 
      activity.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.type.toLowerCase().includes(searchTerm.toLowerCase())
    );
  
  // Get badge variant based on activity type
  const getBadgeVariant = (type: string): "default" | "destructive" | "secondary" | "outline" => {
    switch (type) {
      case "create": return "secondary";
      case "update": return "secondary";
      case "delete": return "destructive";
      case "login": return "secondary";
      case "export": return "outline";
      default: return "default";
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 bg-neutral-100 dark:bg-neutral-900">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-800 dark:text-neutral-100">Audit Trail</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Track all system activities and user actions</p>
        </div>
        <Button variant="outline">
          <span className="material-icons mr-2">download</span>
          Export Logs
        </Button>
      </div>
      
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle>Activity Filters</CardTitle>
          <CardDescription>Filter the audit trail by type or search for specific events</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search activities..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="w-full md:w-64">
              <Select value={activityFilter} onValueChange={setActivityFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Activities</SelectItem>
                  <SelectItem value="create">Create</SelectItem>
                  <SelectItem value="update">Update</SelectItem>
                  <SelectItem value="delete">Delete</SelectItem>
                  <SelectItem value="login">Login</SelectItem>
                  <SelectItem value="export">Export</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full md:w-auto">
              <Button variant="secondary" onClick={() => { setSearchTerm(""); setActivityFilter("all"); }}>
                Reset Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>System Activities</CardTitle>
          <CardDescription>Showing {filteredActivities.length} activities</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="text-center py-8 text-neutral-400 dark:text-neutral-500">
              No activities found matching the current filters.
            </div>
          ) : (
            <div className="relative">
              <div className="absolute top-0 bottom-0 left-6 w-px bg-neutral-200 dark:bg-neutral-700"></div>
              <div className="space-y-6 relative">
                {filteredActivities.map(activity => (
                  <div key={activity.id} className="relative pl-8">
                    <div className="absolute left-0 w-12 h-12 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-primary absolute left-5 z-10"></div>
                    </div>
                    <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg border border-neutral-200 dark:border-neutral-700">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <Badge variant={getBadgeVariant(activity.type)} className="mr-2">
                            {activity.type.charAt(0).toUpperCase() + activity.type.slice(1)}
                          </Badge>
                          <span className="text-sm text-neutral-600 dark:text-neutral-300">
                            User ID: {activity.userId}
                          </span>
                        </div>
                        <span className="text-sm text-neutral-500 dark:text-neutral-400">
                          {formatDate(activity.timestamp)}
                        </span>
                      </div>
                      <p className="text-neutral-800 dark:text-neutral-200 font-medium">
                        {activity.description}
                      </p>
                      {activity.metadata && (
                        <div className="mt-2 text-xs bg-neutral-50 dark:bg-neutral-900 p-2 rounded border border-neutral-200 dark:border-neutral-700 font-mono">
                          <pre className="whitespace-pre-wrap break-all">
                            {JSON.stringify(activity.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}