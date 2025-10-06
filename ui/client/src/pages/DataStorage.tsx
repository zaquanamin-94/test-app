import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatBytes, formatDate, getFileIcon } from "@/lib/utils";

interface InputFile {
  id: number;
  workflowId: number;
  filename: string;
  fileType: string;
  fileSize: number;
  fileUri: string;
  metadata: any;
  createdAt: string;
  updatedAt: string;
}

interface Workflow {
  id: number;
  name: string;
  projectId: number;
}

interface Project {
  id: number;
  name: string;
}

export default function DataStorage() {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Static empty data instead of API calls
  const projects: Project[] = [];
  const workflows: Workflow[] = [];
  const files: InputFile[] = [];
  const isLoadingFiles = false;
  
  // Filter files based on search query
  const filteredFiles = files.filter(file => 
    file.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
    file.fileType.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  // Helper to get workflow name
  const getWorkflowName = (workflowId: number) => {
    const workflow = workflows.find(w => w.id === workflowId);
    return workflow ? workflow.name : "Unknown Workflow";
  };
  
  // Helper to get project name
  const getProjectName = (workflowId: number) => {
    const workflow = workflows.find(w => w.id === workflowId);
    if (!workflow) return "Unknown Project";
    
    const project = projects.find(p => p.id === workflow.projectId);
    return project ? project.name : "Unknown Project";
  };
  
  // Helper to get file icon and classes
  const getFileTypeIcon = (fileType: string, filename: string) => {
    const icon = getFileIcon(filename);
    let bgClass = "bg-blue-100 dark:bg-blue-900";
    let textClass = "text-blue-500 dark:text-blue-300";
    
    if (icon === "image") {
      bgClass = "bg-purple-100 dark:bg-purple-900";
      textClass = "text-purple-500 dark:text-purple-300";
    } else if (icon === "mic") {
      bgClass = "bg-green-100 dark:bg-green-900";
      textClass = "text-green-500 dark:text-green-300";
    } else if (icon === "table_chart") {
      bgClass = "bg-orange-100 dark:bg-orange-900";
      textClass = "text-orange-500 dark:text-orange-300";
    }
    
    return [icon, bgClass, textClass];
  };
  
  // Group files by project
  const filesByProject: Record<string, InputFile[]> = {};
  files.forEach(file => {
    const projectName = getProjectName(file.workflowId);
    if (!filesByProject[projectName]) {
      filesByProject[projectName] = [];
    }
    filesByProject[projectName].push(file);
  });
  
  // Sort files by date (most recent first)
  const recentFiles = [...files].sort((a, b) => 
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  ).slice(0, 5);

  return (
    <main className="flex-1 overflow-y-auto p-5 bg-neutral-100 dark:bg-neutral-900">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-800 dark:text-neutral-100">Centralized Data Storage</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Manage, organize, and access all your data files in one place</p>
        </div>
        <div className="flex space-x-3 mt-3 md:mt-0">
          <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <span className="material-icons mr-2">upload_file</span>
                Upload Files
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload Files</DialogTitle>
                <DialogDescription>
                  Upload files to the centralized storage system.
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Project</label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="Select project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map(project => (
                        <SelectItem key={project.id} value={project.id.toString()}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-sm font-medium">Workflow</label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="Select workflow" />
                    </SelectTrigger>
                    <SelectContent>
                      {workflows.map(workflow => (
                        <SelectItem key={workflow.id} value={workflow.id.toString()}>
                          {workflow.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-sm font-medium">File</label>
                  <div className="mt-2 border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-lg p-6 text-center">
                    <span className="material-icons text-4xl text-neutral-400 dark:text-neutral-500 mb-2">cloud_upload</span>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Drag and drop files here, or <span className="text-primary">browse</span>
                    </p>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
                      Supports CSV, JSON, ZIP, images, audio files
                    </p>
                  </div>
                </div>
              </div>
              
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
                  Cancel
                </Button>
                <Button>
                  Upload
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      
      <div className="mb-6">
        <Input
          placeholder="Search files by name or type..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-md"
        />
      </div>
      
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>All Files</CardTitle>
            <CardDescription>Browse and manage all your data files</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="grid grid-cols-4 mb-4">
                <TabsTrigger value="all">All Files</TabsTrigger>
                <TabsTrigger value="recent">Recent</TabsTrigger>
                <TabsTrigger value="by-project">By Project</TabsTrigger>
                <TabsTrigger value="by-type">By Type</TabsTrigger>
              </TabsList>
              
              <TabsContent value="all">
                {isLoadingFiles ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                    {searchQuery ? "No files found matching your search criteria" : "No files found. Upload files to get started."}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredFiles.map(file => {
                      const [icon, bgClass, textClass] = getFileTypeIcon(file.fileType, file.filename);
                      
                      return (
                        <div 
                          key={file.id}
                          className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-4 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                        >
                          <div className="flex items-start">
                            <div className={`w-10 h-10 rounded-lg ${bgClass} flex items-center justify-center mr-3`}>
                              <span className={`material-icons ${textClass}`}>{icon}</span>
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between">
                                <h3 className="font-medium dark:text-white">{file.filename}</h3>
                                <span className="text-sm text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </div>
                              <div className="flex justify-between mt-1">
                                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                  {getWorkflowName(file.workflowId)} • {getProjectName(file.workflowId)}
                                </p>
                                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                  Updated {formatDate(file.updatedAt)}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-end space-x-2 mt-3">
                            <Button variant="outline" size="sm">
                              <span className="material-icons text-sm mr-1">visibility</span>
                              View
                            </Button>
                            <Button variant="outline" size="sm">
                              <span className="material-icons text-sm mr-1">download</span>
                              Download
                            </Button>
                            <Button size="sm">
                              <span className="material-icons text-sm mr-1">edit_note</span>
                              Process
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="recent">
                {isLoadingFiles ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : recentFiles.length === 0 ? (
                  <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                    No recent files found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recentFiles.map(file => {
                      const [icon, bgClass, textClass] = getFileTypeIcon(file.fileType, file.filename);
                      
                      return (
                        <div 
                          key={file.id}
                          className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-4 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                        >
                          <div className="flex items-start">
                            <div className={`w-10 h-10 rounded-lg ${bgClass} flex items-center justify-center mr-3`}>
                              <span className={`material-icons ${textClass}`}>{icon}</span>
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between">
                                <h3 className="font-medium dark:text-white">{file.filename}</h3>
                                <span className="text-sm text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </div>
                              <div className="flex justify-between mt-1">
                                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                  {getWorkflowName(file.workflowId)} • {getProjectName(file.workflowId)}
                                </p>
                                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                  Updated {formatDate(file.updatedAt)}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-end space-x-2 mt-3">
                            <Button variant="outline" size="sm">
                              <span className="material-icons text-sm mr-1">visibility</span>
                              View
                            </Button>
                            <Button variant="outline" size="sm">
                              <span className="material-icons text-sm mr-1">download</span>
                              Download
                            </Button>
                            <Button size="sm">
                              <span className="material-icons text-sm mr-1">edit_note</span>
                              Process
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="by-project">
                {isLoadingFiles ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : Object.keys(filesByProject).length === 0 ? (
                  <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                    No files found.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Object.entries(filesByProject).map(([projectName, projectFiles]) => (
                      <div key={projectName}>
                        <h3 className="font-medium text-lg mb-3 dark:text-white">{projectName}</h3>
                        <div className="space-y-3">
                          {projectFiles.map(file => {
                            const [icon, bgClass, textClass] = getFileTypeIcon(file.fileType, file.filename);
                            
                            return (
                              <div 
                                key={file.id}
                                className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-3 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                              >
                                <div className="flex items-center">
                                  <div className={`w-8 h-8 rounded-lg ${bgClass} flex items-center justify-center mr-3`}>
                                    <span className={`material-icons text-sm ${textClass}`}>{icon}</span>
                                  </div>
                                  <div className="flex-1">
                                    <div className="flex justify-between">
                                      <h4 className="font-medium dark:text-white">{file.filename}</h4>
                                      <span className="text-sm text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                                    </div>
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                      {getWorkflowName(file.workflowId)} • Updated {formatDate(file.updatedAt)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="by-type">
                {isLoadingFiles ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : files.length === 0 ? (
                  <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                    No files found.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Card>
                      <CardHeader className="py-3">
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-2">
                            <span className="material-icons text-sm text-blue-500 dark:text-blue-300">table_chart</span>
                          </div>
                          <CardTitle className="text-base">CSV/Text Files</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {files
                            .filter(file => ['csv', 'txt', 'text'].includes(file.fileType.toLowerCase()))
                            .slice(0, 5)
                            .map(file => (
                              <li key={file.id} className="flex justify-between items-center text-sm">
                                <span className="truncate max-w-[180px] dark:text-neutral-300">{file.filename}</span>
                                <span className="text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </li>
                            ))}
                          {files.filter(file => ['csv', 'txt', 'text'].includes(file.fileType.toLowerCase())).length === 0 && (
                            <li className="text-sm text-neutral-400 dark:text-neutral-500">No CSV/Text files</li>
                          )}
                        </ul>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="py-3">
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900 flex items-center justify-center mr-2">
                            <span className="material-icons text-sm text-green-500 dark:text-green-300">mic</span>
                          </div>
                          <CardTitle className="text-base">Audio Files</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {files
                            .filter(file => ['wav', 'mp3', 'ogg', 'audio'].includes(file.fileType.toLowerCase()))
                            .slice(0, 5)
                            .map(file => (
                              <li key={file.id} className="flex justify-between items-center text-sm">
                                <span className="truncate max-w-[180px] dark:text-neutral-300">{file.filename}</span>
                                <span className="text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </li>
                            ))}
                          {files.filter(file => ['wav', 'mp3', 'ogg', 'audio'].includes(file.fileType.toLowerCase())).length === 0 && (
                            <li className="text-sm text-neutral-400 dark:text-neutral-500">No audio files</li>
                          )}
                        </ul>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="py-3">
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center mr-2">
                            <span className="material-icons text-sm text-purple-500 dark:text-purple-300">image</span>
                          </div>
                          <CardTitle className="text-base">Image Files</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {files
                            .filter(file => ['jpg', 'png', 'image'].includes(file.fileType.toLowerCase()))
                            .slice(0, 5)
                            .map(file => (
                              <li key={file.id} className="flex justify-between items-center text-sm">
                                <span className="truncate max-w-[180px] dark:text-neutral-300">{file.filename}</span>
                                <span className="text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </li>
                            ))}
                          {files.filter(file => ['jpg', 'png', 'image'].includes(file.fileType.toLowerCase())).length === 0 && (
                            <li className="text-sm text-neutral-400 dark:text-neutral-500">No image files</li>
                          )}
                        </ul>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="py-3">
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900 flex items-center justify-center mr-2">
                            <span className="material-icons text-sm text-orange-500 dark:text-orange-300">folder_zip</span>
                          </div>
                          <CardTitle className="text-base">Archive Files</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {files
                            .filter(file => ['zip', 'tar', 'gz', 'rar'].includes(file.fileType.toLowerCase()))
                            .slice(0, 5)
                            .map(file => (
                              <li key={file.id} className="flex justify-between items-center text-sm">
                                <span className="truncate max-w-[180px] dark:text-neutral-300">{file.filename}</span>
                                <span className="text-neutral-500 dark:text-neutral-400">{formatBytes(file.fileSize)}</span>
                              </li>
                            ))}
                          {files.filter(file => ['zip', 'tar', 'gz', 'rar'].includes(file.fileType.toLowerCase())).length === 0 && (
                            <li className="text-sm text-neutral-400 dark:text-neutral-500">No archive files</li>
                          )}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
