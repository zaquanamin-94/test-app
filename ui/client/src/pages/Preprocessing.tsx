import { useState } from "react";
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Input,
  Textarea,
  Modal,
  ModalDialog,
  ModalClose,
  DialogTitle,
  DialogContent,
  Select,
  Option,
  LinearProgress,
  Tooltip,
  Tabs,
  TabList,
  Tab,
  TabPanel,
  Sheet,
  Stack,
  Chip,
  IconButton,
  Grid
} from "@mui/joy";
import { 
  Computer,
  Code,
  Search,
  PlayArrow,
  Edit,
  Add,
  AddCircleOutline,
  FileDownload,
  Receipt,
  Save,
  Refresh
} from "@mui/icons-material";
import { formatDate } from "@/lib/utils";

interface Workflow {
  id: number;
  name: string;
  projectId: number;
  status: string;
  progress: number;
}

interface InputFile {
  id: number;
  workflowId: number;
  filename: string;
}

export default function Preprocessing() {
  const [selectedWorkflow, setSelectedWorkflow] = useState<number | null>(null);
  const [isScriptDialogOpen, setIsScriptDialogOpen] = useState(false);
  const [isRunningScript, setIsRunningScript] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  
  // Static empty data instead of API calls
  const workflows: Workflow[] = [];
  const files: InputFile[] = [];
  const isLoadingWorkflows = false;
  const isLoadingFiles = false;
  
  // Sort workflows to show "processing" status first
  const sortedWorkflows = [...workflows].sort((a, b) => {
    if (a.status === 'processing' && b.status !== 'processing') return -1;
    if (a.status !== 'processing' && b.status === 'processing') return 1;
    return 0;
  });
  
  // Mock run script function
  const runScript = () => {
    setIsRunningScript(true);
    // Simulate script execution
    setTimeout(() => {
      setIsRunningScript(false);
      setIsScriptDialogOpen(false);
    }, 3000);
  };
  
  // Sample preprocessing scripts
  const scripts = [
    {
      id: 1,
      name: "Text Normalization",
      description: "Normalize text by removing special characters, lowercasing, and stemming.",
      language: "python",
      lastRun: "2023-10-15T14:30:00Z",
      fileTypes: ["csv", "txt"]
    },
    {
      id: 2,
      name: "Audio Preprocessing",
      description: "Normalize audio volume, remove silence, and convert to standard format.",
      language: "python",
      lastRun: "2023-10-10T09:15:00Z",
      fileTypes: ["wav", "mp3"]
    },
    {
      id: 3,
      name: "Image Resizing",
      description: "Resize images to standard dimensions and normalize color channels.",
      language: "python",
      lastRun: "2023-10-05T16:45:00Z",
      fileTypes: ["jpg", "png"]
    }
  ];
  
  // Sample environments
  const environments = [
    {
      id: 1,
      name: "Python 3.9 NLP",
      description: "Python environment with NLTK, spaCy, and scikit-learn.",
      type: "container",
      lastUpdated: "2023-10-01T10:00:00Z"
    },
    {
      id: 2,
      name: "Audio Processing",
      description: "Environment with librosa, ffmpeg, and numpy for audio processing.",
      type: "container",
      lastUpdated: "2023-09-20T14:20:00Z"
    },
    {
      id: 3,
      name: "Computer Vision",
      description: "Environment with OpenCV, PIL, and TensorFlow for image processing.",
      type: "container",
      lastUpdated: "2023-09-15T11:30:00Z"
    }
  ];
  
  // Sample runtime logs
  const logs = [
    {
      id: 1,
      scriptName: "Text Normalization",
      workflow: "Text Classification Dataset",
      startTime: "2023-10-15T14:30:00Z",
      endTime: "2023-10-15T14:32:45Z",
      status: "completed",
      filesProcessed: 3
    },
    {
      id: 2,
      scriptName: "Audio Preprocessing",
      workflow: "Voice Command Dataset",
      startTime: "2023-10-10T09:15:00Z",
      endTime: "2023-10-10T09:45:30Z",
      status: "completed",
      filesProcessed: 200
    },
    {
      id: 3,
      scriptName: "Image Resizing",
      workflow: "Image Classification Set",
      startTime: "2023-10-05T16:45:00Z",
      endTime: "2023-10-05T17:10:15Z",
      status: "completed",
      filesProcessed: 500
    }
  ];

  return (
    <Box sx={{ flex: 1, overflow: 'auto', p: 3, bgcolor: 'background.surface' }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} sx={{ mb: 3 }}>
        <Box>
          <Typography level="h2" sx={{ color: 'text.primary' }}>Preprocessing Module</Typography>
          <Typography level="body-md" sx={{ color: 'text.secondary', mt: 0.5 }}>Execute preprocessing scripts in containerized environments</Typography>
        </Box>
        <Stack direction="row" spacing={2} sx={{ mt: { xs: 2, md: 0 } }}>
          <Button variant="outlined" startDecorator={<Computer />} onClick={() => setActiveTab(1)}>
            Environments
          </Button>
          <Button startDecorator={<Code />} onClick={() => setIsScriptDialogOpen(true)}>
            New Script
          </Button>
        </Stack>
      </Stack>
      
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Workflow Selection */}
        <Grid xs={12} lg={4}>
          <Card variant="outlined">
            <CardContent>
              <Typography level="h4" sx={{ mb: 1 }}>Workflows</Typography>
              <Typography level="body-sm" sx={{ color: 'text.secondary', mb: 2 }}>Select a workflow to run preprocessing</Typography>
              
              <Input 
                placeholder="Search workflows..." 
                startDecorator={<Search />}
                sx={{ mb: 2 }}
              />
              
              <Box sx={{ maxHeight: 'calc(100vh - 320px)', overflow: 'auto' }}>
                <Stack spacing={1}>
                  {isLoadingWorkflows ? (
                    <>
                      <Sheet sx={{ height: 64, borderRadius: 'sm' }} />
                      <Sheet sx={{ height: 64, borderRadius: 'sm' }} />
                      <Sheet sx={{ height: 64, borderRadius: 'sm' }} />
                    </>
                  ) : sortedWorkflows.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.tertiary' }}>
                      No workflows found. Create a workflow first.
                    </Box>
                  ) : (
                    sortedWorkflows.map(workflow => {
                      const isSelected = selectedWorkflow === workflow.id;
                      const isProcessing = workflow.status === 'processing';
                      
                      return (
                        <Card 
                          key={workflow.id}
                          variant={isSelected ? "soft" : "outlined"}
                          color={isProcessing ? "primary" : "neutral"}
                          sx={{ 
                            cursor: 'pointer',
                            '&:hover': { bgcolor: 'background.level1' }
                          }}
                          onClick={() => setSelectedWorkflow(workflow.id)}
                        >
                          <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography level="title-sm">{workflow.name}</Typography>
                              {isProcessing && (
                                <Chip size="sm" color="primary">
                                  Processing
                                </Chip>
                              )}
                            </Stack>
                            {isProcessing && (
                              <Box sx={{ mt: 1 }}>
                                <LinearProgress 
                                  determinate 
                                  value={workflow.progress} 
                                  size="sm"
                                  sx={{ mb: 0.5 }}
                                />
                                <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
                                  {workflow.progress}% complete
                                </Typography>
                              </Box>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </Stack>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        {/* Main Content Area */}
        <Grid xs={12} lg={8}>
          <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue as number)}>
            <TabList>
              <Tab>Scripts</Tab>
              <Tab>Environments</Tab>
              <Tab>Runtime Logs</Tab>
            </TabList>
            
            <TabPanel value={0}>
              <Stack spacing={2}>
                {scripts.map(script => (
                  <Card key={script.id} variant="outlined">
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                        <Box>
                          <Typography level="title-md">{script.name}</Typography>
                          <Typography level="body-sm" sx={{ color: 'text.secondary' }}>{script.description}</Typography>
                        </Box>
                        <Chip size="sm" variant="soft">
                          {script.language}
                        </Chip>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
                            Last run: {formatDate(script.lastRun)}
                          </Typography>
                          <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                            {script.fileTypes.map(type => (
                              <Chip 
                                key={type}
                                size="sm"
                                color="primary"
                                variant="soft"
                              >
                                {type}
                              </Chip>
                            ))}
                          </Stack>
                        </Box>
                        <Stack direction="row" spacing={1}>
                          <Button variant="outlined" size="sm" startDecorator={<Edit />}>
                            Edit
                          </Button>
                          <Button 
                            size="sm"
                            disabled={!selectedWorkflow}
                            onClick={() => runScript()}
                            startDecorator={<PlayArrow />}
                          >
                            Run
                          </Button>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
                
                <Card variant="outlined" sx={{ border: '2px dashed', borderColor: 'divider' }}>
                  <CardContent>
                    <Stack alignItems="center" spacing={2} sx={{ py: 3 }}>
                      <AddCircleOutline sx={{ fontSize: 48, color: 'text.tertiary' }} />
                      <Typography sx={{ textAlign: 'center', color: 'text.secondary' }}>Create a new preprocessing script</Typography>
                      <Button 
                        variant="outlined" 
                        startDecorator={<Add />}
                        onClick={() => setIsScriptDialogOpen(true)}
                      >
                        New Script
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            </TabPanel>
            
            <TabPanel value={1}>
              <Stack spacing={2}>
                {environments.map(env => (
                  <Card key={env.id} variant="outlined">
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                        <Box>
                          <Typography level="title-md">{env.name}</Typography>
                          <Typography level="body-sm" sx={{ color: 'text.secondary' }}>{env.description}</Typography>
                        </Box>
                        <Chip size="sm" variant="soft">
                          {env.type}
                        </Chip>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
                          Last updated: {formatDate(env.lastUpdated)}
                        </Typography>
                        <Stack direction="row" spacing={1}>
                          <Button variant="outlined" size="sm" startDecorator={<FileDownload />}>
                            Export
                          </Button>
                          <Button size="sm" variant="outlined" startDecorator={<Edit />}>
                            Edit
                          </Button>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
                
                <Card variant="outlined" sx={{ border: '2px dashed', borderColor: 'divider' }}>
                  <CardContent>
                    <Stack alignItems="center" spacing={2} sx={{ py: 3 }}>
                      <AddCircleOutline sx={{ fontSize: 48, color: 'text.tertiary' }} />
                      <Typography sx={{ textAlign: 'center', color: 'text.secondary' }}>Create a new runtime environment</Typography>
                      <Button variant="outlined" startDecorator={<Add />}>
                        New Environment
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            </TabPanel>
            
            <TabPanel value={2}>
              <Card variant="outlined">
                <CardContent>
                  <Typography level="title-md" sx={{ mb: 1 }}>Runtime Logs</Typography>
                  <Typography level="body-sm" sx={{ color: 'text.secondary', mb: 3 }}>View the logs of script executions</Typography>
                  <Stack spacing={2}>
                    {logs.map(log => (
                      <Card 
                        key={log.id}
                        variant="outlined"
                      >
                        <CardContent>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                            <Typography level="title-sm">{log.scriptName}</Typography>
                            <Chip 
                              size="sm"
                              color={log.status === 'completed' ? 'success' : 'warning'}
                              variant="soft"
                            >
                              {log.status}
                            </Chip>
                          </Stack>
                          <Typography level="body-sm" sx={{ color: 'text.secondary', mb: 1 }}>
                            {log.workflow} • {log.filesProcessed} files processed
                          </Typography>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
                              {formatDate(log.startTime)} - {formatDate(log.endTime)}
                            </Typography>
                            <Button variant="outlined" size="sm" startDecorator={<Receipt />}>
                              View Logs
                            </Button>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            </TabPanel>
          </Tabs>
        </Grid>
      </Grid>
      
      {/* Create Script Dialog */}
      <Modal open={isScriptDialogOpen} onClose={() => setIsScriptDialogOpen(false)}>
        <ModalDialog sx={{ maxWidth: 800, width: '90vw' }}>
          <ModalClose />
          <DialogTitle>Create Preprocessing Script</DialogTitle>
          <DialogContent>
            Define a script to preprocess your data in a containerized environment.
          </DialogContent>
          
          <Grid container spacing={3} sx={{ mt: 2 }}>
            <Grid xs={12} md={6}>
              <Stack spacing={2}>
                <Box>
                  <Typography level="body-sm" sx={{ mb: 1, fontWeight: 'md' }}>Script Name</Typography>
                  <Input placeholder="e.g., Text Normalization" />
                </Box>
                
                <Box>
                  <Typography level="body-sm" sx={{ mb: 1, fontWeight: 'md' }}>Description</Typography>
                  <Textarea placeholder="Describe what this script does..." minRows={3} />
                </Box>
                
                <Box>
                  <Typography level="body-sm" sx={{ mb: 1, fontWeight: 'md' }}>Environment</Typography>
                  <Select defaultValue="1">
                    {environments.map(env => (
                      <Option key={env.id} value={env.id.toString()}>
                        {env.name}
                      </Option>
                    ))}
                  </Select>
                </Box>
                
                <Box>
                  <Typography level="body-sm" sx={{ mb: 1, fontWeight: 'md' }}>Input File Types</Typography>
                  <Input placeholder="csv, txt, json" />
                  <Typography level="body-xs" sx={{ color: 'text.tertiary', mt: 0.5 }}>
                    Comma-separated list of file extensions
                  </Typography>
                </Box>
              </Stack>
            </Grid>
            
            <Grid xs={12} md={6}>
              <Box>
                <Typography level="body-sm" sx={{ mb: 1, fontWeight: 'md' }}>Script Code</Typography>
                <Card variant="outlined" sx={{ fontFamily: 'monospace' }}>
                  <Box sx={{ display: 'flex', borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Box sx={{ px: 2, py: 1, bgcolor: 'background.level1', color: 'text.secondary' }}>
                      Python
                    </Box>
                    <Box sx={{ px: 2, py: 1, flex: 1, textAlign: 'right', color: 'text.secondary' }}>
                      preprocessing.py
                    </Box>
                  </Box>
                  <Textarea 
                    sx={{ fontFamily: 'monospace', border: 'none', minHeight: 280 }}
                    placeholder="# Write your preprocessing code here
import pandas as pd
import numpy as np

def preprocess(input_file, output_file):
    # Read the input file
    df = pd.read_csv(input_file)
    
    # Preprocessing steps
    # ...
    
    # Save the result
    df.to_csv(output_file, index=False)
"
                  />
                </Card>
              </Box>
            </Grid>
          </Grid>
          
          <Stack direction="row" spacing={2} sx={{ mt: 3, justifyContent: 'flex-end' }}>
            <Button variant="outlined" onClick={() => setIsScriptDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isRunningScript} startDecorator={isRunningScript ? <Refresh sx={{ animation: 'spin 1s linear infinite' }} /> : <Save />}>
              {isRunningScript ? 'Creating...' : 'Save Script'}
            </Button>
          </Stack>
        </ModalDialog>
      </Modal>
    </Box>
  );
}
