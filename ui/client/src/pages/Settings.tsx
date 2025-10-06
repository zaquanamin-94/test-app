import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function Settings() {
  const [themeSetting, setThemeSetting] = useState("system");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [exportFormat, setExportFormat] = useState("json");
  const [apiEndpoint, setApiEndpoint] = useState("https://api.example.com");
  
  // Mock settings save
  const saveSettings = () => {
    console.log('Settings saved:', {
      theme: themeSetting,
      notifications: notificationsEnabled,
      exportFormat,
      apiEndpoint
    });
  };
  
  // Mock database backup
  const createBackup = () => {
    console.log('Database backup created');
  };
  
  return (
    <main className="flex-1 overflow-y-auto p-5 bg-neutral-100 dark:bg-neutral-900">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-800 dark:text-neutral-100">Settings</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Configure application settings and preferences</p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
          <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
            <h2 className="text-lg font-semibold dark:text-white">Settings Categories</h2>
          </div>
          <div className="p-4 space-y-1">
            <div className="p-2 rounded-md bg-neutral-100 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-100 font-medium">
              <span className="material-icons align-middle mr-2 text-sm">palette</span>
              Appearance
            </div>
            <div className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer">
              <span className="material-icons align-middle mr-2 text-sm">notifications</span>
              Notifications
            </div>
            <div className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer">
              <span className="material-icons align-middle mr-2 text-sm">file_download</span>
              Export & Import
            </div>
            <div className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer">
              <span className="material-icons align-middle mr-2 text-sm">backup</span>
              Backup & Restore
            </div>
            <div className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer">
              <span className="material-icons align-middle mr-2 text-sm">api</span>
              API Settings
            </div>
            <div className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer">
              <span className="material-icons align-middle mr-2 text-sm">info</span>
              About
            </div>
          </div>
        </div>
        
        <div className="lg:col-span-2">
          <Tabs defaultValue="appearance" className="w-full">
            <TabsList className="grid grid-cols-3 mb-4">
              <TabsTrigger value="appearance">Appearance</TabsTrigger>
              <TabsTrigger value="export">Export & Import</TabsTrigger>
              <TabsTrigger value="api">API Settings</TabsTrigger>
            </TabsList>
            
            <TabsContent value="appearance">
              <Card>
                <CardHeader>
                  <CardTitle>Appearance Settings</CardTitle>
                  <CardDescription>
                    Customize the look and feel of the application
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-medium mb-2 dark:text-white">Theme</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div
                          className={`p-4 border rounded-lg cursor-pointer flex flex-col items-center ${
                            themeSetting === "light" ? "border-primary-light bg-neutral-50 dark:bg-neutral-800" : "border-neutral-200 dark:border-neutral-700"
                          }`}
                          onClick={() => setThemeSetting("light")}
                        >
                          <div className="w-12 h-12 rounded-full bg-white border border-neutral-200 flex items-center justify-center mb-2">
                            <span className="material-icons text-yellow-500">light_mode</span>
                          </div>
                          <span className="font-medium dark:text-white">Light</span>
                        </div>
                        
                        <div
                          className={`p-4 border rounded-lg cursor-pointer flex flex-col items-center ${
                            themeSetting === "dark" ? "border-primary-light bg-neutral-50 dark:bg-neutral-800" : "border-neutral-200 dark:border-neutral-700"
                          }`}
                          onClick={() => setThemeSetting("dark")}
                        >
                          <div className="w-12 h-12 rounded-full bg-neutral-800 border border-neutral-700 flex items-center justify-center mb-2">
                            <span className="material-icons text-blue-400">dark_mode</span>
                          </div>
                          <span className="font-medium dark:text-white">Dark</span>
                        </div>
                        
                        <div
                          className={`p-4 border rounded-lg cursor-pointer flex flex-col items-center ${
                            themeSetting === "system" ? "border-primary-light bg-neutral-50 dark:bg-neutral-800" : "border-neutral-200 dark:border-neutral-700"
                          }`}
                          onClick={() => setThemeSetting("system")}
                        >
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-white to-neutral-800 border border-neutral-300 flex items-center justify-center mb-2">
                            <span className="material-icons text-purple-500">computer</span>
                          </div>
                          <span className="font-medium dark:text-white">System</span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-medium mb-2 dark:text-white">Notifications</h3>
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="notifications" className="text-base">Enable Notifications</Label>
                          <p className="text-sm text-neutral-500 dark:text-neutral-400">
                            Receive notifications about workflow updates
                          </p>
                        </div>
                        <Switch
                          id="notifications"
                          checked={notificationsEnabled}
                          onCheckedChange={setNotificationsEnabled}
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="pt-4 flex justify-end">
                    <Button onClick={saveSettings}>
                      Save Appearance Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="export">
              <Card>
                <CardHeader>
                  <CardTitle>Export & Import Settings</CardTitle>
                  <CardDescription>
                    Configure how data is exported and imported
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <Label htmlFor="format" className="text-base mb-2 block">Default Export Format</Label>
                    <Select value={exportFormat} onValueChange={setExportFormat}>
                      <SelectTrigger id="format" className="w-full">
                        <SelectValue placeholder="Select format" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="json">JSON</SelectItem>
                        <SelectItem value="csv">CSV</SelectItem>
                        <SelectItem value="xml">XML</SelectItem>
                        <SelectItem value="yaml">YAML</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                      Choose the default format for exporting data
                    </p>
                  </div>
                  
                  <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
                    <h3 className="text-lg font-medium mb-3 dark:text-white">Backup & Restore</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 border border-neutral-200 dark:border-neutral-700 rounded-lg">
                        <h4 className="font-medium dark:text-white mb-2">Create Backup</h4>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-3">
                          Create a complete backup of all data
                        </p>
                        <Button onClick={createBackup} className="w-full">
                          <span className="material-icons mr-2 text-sm">backup</span>
                          Backup Now
                        </Button>
                      </div>
                      
                      <div className="p-4 border border-neutral-200 dark:border-neutral-700 rounded-lg">
                        <h4 className="font-medium dark:text-white mb-2">Restore Backup</h4>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-3">
                          Restore from a previous backup
                        </p>
                        <Button variant="outline" className="w-full">
                          <span className="material-icons mr-2 text-sm">restore</span>
                          Restore Backup
                        </Button>
                      </div>
                    </div>
                  </div>
                  
                  <div className="pt-4 flex justify-end">
                    <Button onClick={saveSettings}>
                      Save Export Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="api">
              <Card>
                <CardHeader>
                  <CardTitle>API Settings</CardTitle>
                  <CardDescription>
                    Configure API endpoints and authentication
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <Label htmlFor="api-endpoint" className="text-base mb-2 block">API Endpoint</Label>
                    <Input
                      id="api-endpoint"
                      value={apiEndpoint}
                      onChange={(e) => setApiEndpoint(e.target.value)}
                      placeholder="https://api.example.com"
                    />
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                      The base URL for the API
                    </p>
                  </div>
                  
                  <div>
                    <Label htmlFor="api-key" className="text-base mb-2 block">API Key</Label>
                    <Input
                      id="api-key"
                      type="password"
                      placeholder="••••••••••••••••••••••••••"
                    />
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                      Your secret API key for authentication
                    </p>
                  </div>
                  
                  <div>
                    <Label htmlFor="api-notes" className="text-base mb-2 block">API Notes</Label>
                    <Textarea
                      id="api-notes"
                      placeholder="Notes about API usage..."
                      className="resize-none"
                      rows={4}
                    />
                  </div>
                  
                  <div className="pt-4 flex justify-end">
                    <Button onClick={saveSettings}>
                      Save API Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </main>
  );
}