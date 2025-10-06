import { useState } from "react";
import { formatDate } from "@/lib/utils";

import {
  Box,
  Typography,
  Button,
  Input,
  Select,
  Option,
  Card,
  CardContent,
  Chip,
  Modal,
  ModalDialog,
  ModalClose,
  DialogTitle,
  DialogContent,
  IconButton,
  Stack,
  Table,
  Sheet,
  Avatar,
  Grid,
  LinearProgress,
  Alert,
  Textarea
} from '@mui/joy';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  Eye, 
  MessageSquare, 
  Filter,
  Search,
  TrendingUp,
  AlertTriangle,
  FileCheck
} from "lucide-react";

interface Annotation {
  id: number;
  workflowId: number;
  inputFileId: number;
  annotatorId: number;
  content: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface Workflow {
  id: number;
  projectId: number;
  name: string;
  description: string;
  status: string;
}

interface InputFile {
  id: number;
  workflowId: number;
  filename: string;
  fileType: string;
  content: string;
}

export default function Validation() {
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null);
  const [isValidationDialogOpen, setIsValidationDialogOpen] = useState(false);
  const [validationComment, setValidationComment] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  
  // Static empty data instead of API calls
  const workflows: Workflow[] = [];
  const annotations: Annotation[] = [];
  const inputFiles: InputFile[] = [];

  const getInputFile = (inputFileId: number) => {
    return inputFiles.find(f => f.id === inputFileId);
  };

  const filteredAnnotations = annotations.filter(annotation => {
    if (filterStatus === "all") return true;
    return annotation.status === filterStatus;
  });

  const getStatusColor = (status: string): "primary" | "success" | "warning" | "danger" | "neutral" => {
    switch (status) {
      case "completed": return "success";
      case "reviewed": return "primary";
      case "draft": return "warning";
      case "rejected": return "danger";
      default: return "neutral";
    }
  };

  const getValidationStats = () => {
    const total = annotations.length;
    const completed = annotations.filter(a => a.status === "completed").length;
    const reviewed = annotations.filter(a => a.status === "reviewed").length;
    const draft = annotations.filter(a => a.status === "draft").length;
    
    return { total, completed, reviewed, draft };
  };

  const handleValidationAction = (annotation: Annotation, action: "approve" | "reject") => {
    const newStatus = action === "approve" ? "reviewed" : "rejected";
    console.log(`Annotation ${action}d:`, { annotation, newStatus });
    setIsValidationDialogOpen(false);
    setSelectedAnnotation(null);
    setValidationComment("");
  };

  const stats = getValidationStats();

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.surface' }}>
      {/* Header */}
      <Sheet 
        variant="outlined"
        sx={{ 
          borderBottom: '1px solid',
          borderColor: 'divider',
          px: 3,
          py: 2,
          bgcolor: 'background.body'
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography level="h2" component="h1">
            Validation Dashboard
          </Typography>
          <Stack direction="row" spacing={2} alignItems="center">
            <Select
              placeholder="Select workflow..."
              value={selectedWorkflow?.id?.toString() || ""}
              onChange={(_, value) => {
                const workflow = workflows.find(w => w.id === Number(value));
                setSelectedWorkflow(workflow || null);
              }}
              sx={{ minWidth: 200 }}
            >
              {workflows.map((workflow) => (
                <Option key={workflow.id} value={workflow.id.toString()}>
                  {workflow.name}
                </Option>
              ))}
            </Select>
          </Stack>
        </Stack>
      </Sheet>

      <Box sx={{ p: 3 }}>
        {!selectedWorkflow ? (
          <Card variant="outlined" sx={{ textAlign: 'center', py: 8 }}>
            <CardContent>
              <FileCheck size={64} style={{ color: 'var(--joy-palette-neutral-300)', margin: '0 auto 16px' }} />
              <Typography level="h3" sx={{ mb: 2 }}>
                Select a Workflow to Begin Validation
              </Typography>
              <Typography level="body-sm" color="neutral" sx={{ mb: 3, maxWidth: 400, mx: 'auto' }}>
                Choose a workflow from the dropdown above to start reviewing and validating annotations.
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Stack spacing={3}>
            {/* Validation Stats */}
            <Grid container spacing={3}>
              <Grid xs={12} sm={6} md={3}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <Avatar variant="soft" color="primary">
                        <FileCheck size={24} />
                      </Avatar>
                      <Box>
                        <Typography level="h3">{stats.total}</Typography>
                        <Typography level="body-sm" color="neutral">Total Annotations</Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid xs={12} sm={6} md={3}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <Avatar variant="soft" color="success">
                        <CheckCircle size={24} />
                      </Avatar>
                      <Box>
                        <Typography level="h3">{stats.reviewed}</Typography>
                        <Typography level="body-sm" color="neutral">Validated</Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid xs={12} sm={6} md={3}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <Avatar variant="soft" color="warning">
                        <Clock size={24} />
                      </Avatar>
                      <Box>
                        <Typography level="h3">{stats.completed}</Typography>
                        <Typography level="body-sm" color="neutral">Pending Review</Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid xs={12} sm={6} md={3}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <Avatar variant="soft" color="neutral">
                        <AlertTriangle size={24} />
                      </Avatar>
                      <Box>
                        <Typography level="h3">{stats.draft}</Typography>
                        <Typography level="body-sm" color="neutral">Draft</Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            {/* Progress Overview */}
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography level="title-lg">
                    Validation Progress
                  </Typography>
                  <Chip variant="soft" color="primary" size="sm">
                    {stats.total > 0 ? Math.round((stats.reviewed / stats.total) * 100) : 0}% Validated
                  </Chip>
                </Stack>
                <LinearProgress 
                  determinate 
                  value={stats.total > 0 ? (stats.reviewed / stats.total) * 100 : 0}
                  size="lg"
                  color="primary"
                  sx={{ mb: 2 }}
                />
                <Typography level="body-sm" color="neutral">
                  {stats.reviewed} of {stats.total} annotations have been validated
                </Typography>
              </CardContent>
            </Card>

            {/* Annotations Table */}
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography level="title-lg">Annotations for Review</Typography>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Select
                      value={filterStatus}
                      onChange={(_, value) => setFilterStatus(value as string)}
                      size="sm"
                      startDecorator={<Filter size={16} />}
                      sx={{ minWidth: 150 }}
                    >
                      <Option value="all">All Status</Option>
                      <Option value="completed">Completed</Option>
                      <Option value="reviewed">Reviewed</Option>
                      <Option value="draft">Draft</Option>
                      <Option value="rejected">Rejected</Option>
                    </Select>
                    <Input 
                      placeholder="Search annotations..." 
                      size="sm"
                      startDecorator={<Search size={16} />}
                      sx={{ width: 250 }} 
                    />
                  </Stack>
                </Stack>
                
                {filteredAnnotations.length === 0 ? (
                  <Alert color="neutral" variant="soft">
                    {filterStatus === "all" 
                      ? "No annotations found for this workflow." 
                      : `No annotations found with status: ${filterStatus}`
                    }
                  </Alert>
                ) : (
                  <Table variant="outlined" size="sm">
                    <thead>
                      <tr>
                        <th>File</th>
                        <th>Content Preview</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAnnotations.map((annotation) => {
                        const inputFile = getInputFile(annotation.inputFileId);
                        
                        return (
                          <tr key={annotation.id}>
                            <td>
                              <Stack direction="row" alignItems="center" spacing={2}>
                                <Avatar size="sm" variant="soft" color="primary">
                                  <FileCheck size={16} />
                                </Avatar>
                                <Box>
                                  <Typography level="body-sm" fontWeight="md">
                                    {inputFile?.filename || "Unknown file"}
                                  </Typography>
                                  <Typography level="body-xs" color="neutral">
                                    {inputFile?.fileType || "Unknown type"}
                                  </Typography>
                                </Box>
                              </Stack>
                            </td>
                            <td>
                              <Typography 
                                level="body-sm"
                                sx={{
                                  maxWidth: 300,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {annotation.content}
                              </Typography>
                            </td>
                            <td>
                              <Chip
                                variant="soft"
                                color={getStatusColor(annotation.status)}
                                size="sm"
                              >
                                {annotation.status}
                              </Chip>
                            </td>
                            <td>
                              <Typography level="body-sm" color="neutral">
                                {formatDate(annotation.createdAt)}
                              </Typography>
                            </td>
                            <td>
                              <Stack direction="row" spacing={1}>
                                <IconButton 
                                  variant="plain" 
                                  color="primary" 
                                  size="sm"
                                  onClick={() => {
                                    setSelectedAnnotation(annotation);
                                    setIsValidationDialogOpen(true);
                                  }}
                                >
                                  <Eye size={16} />
                                </IconButton>
                                {annotation.status === "completed" && (
                                  <>
                                    <IconButton 
                                      variant="plain" 
                                      color="success" 
                                      size="sm"
                                      onClick={() => handleValidationAction(annotation, "approve")}
                                    >
                                      <CheckCircle size={16} />
                                    </IconButton>
                                    <IconButton 
                                      variant="plain" 
                                      color="danger" 
                                      size="sm"
                                      onClick={() => handleValidationAction(annotation, "reject")}
                                    >
                                      <XCircle size={16} />
                                    </IconButton>
                                  </>
                                )}
                              </Stack>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </Stack>
        )}
      </Box>

      {/* Validation Review Modal */}
      <Modal open={isValidationDialogOpen} onClose={() => setIsValidationDialogOpen(false)}>
        <ModalDialog sx={{ minWidth: 600, maxWidth: 800 }}>
          <DialogTitle>Review Annotation</DialogTitle>
          <ModalClose />
          <DialogContent>
            {selectedAnnotation && (
              <Stack spacing={3}>
                <Alert color="primary" variant="soft">
                  File: {getInputFile(selectedAnnotation.inputFileId)?.filename}
                </Alert>
                
                <Box>
                  <Typography level="title-sm" sx={{ mb: 1 }}>Original Content</Typography>
                  <Box 
                    sx={{ 
                      p: 2, 
                      bgcolor: 'background.level1',
                      borderRadius: 'sm',
                      border: '1px solid',
                      borderColor: 'divider',
                      maxHeight: 200,
                      overflow: 'auto',
                      fontFamily: 'monospace',
                      fontSize: 'sm'
                    }}
                  >
                    {getInputFile(selectedAnnotation.inputFileId)?.content || "No content available"}
                  </Box>
                </Box>
                
                <Box>
                  <Typography level="title-sm" sx={{ mb: 1 }}>Annotation</Typography>
                  <Box 
                    sx={{ 
                      p: 2, 
                      bgcolor: 'background.level1',
                      borderRadius: 'sm',
                      border: '1px solid',
                      borderColor: 'divider'
                    }}
                  >
                    <Typography level="body-sm">
                      {selectedAnnotation.content}
                    </Typography>
                  </Box>
                </Box>
                
                <Box>
                  <Typography level="title-sm" sx={{ mb: 1 }}>Validation Comments</Typography>
                  <Textarea
                    placeholder="Add your validation comments here..."
                    value={validationComment}
                    onChange={(e) => setValidationComment(e.target.value)}
                    minRows={3}
                    maxRows={6}
                  />
                </Box>
                
                <Stack direction="row" spacing={2}>
                  <Button
                    variant="solid"
                    color="success"
                    startDecorator={<CheckCircle size={16} />}
                    onClick={() => handleValidationAction(selectedAnnotation, "approve")}
                    sx={{ flex: 1 }}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="solid"
                    color="danger"
                    startDecorator={<XCircle size={16} />}
                    onClick={() => handleValidationAction(selectedAnnotation, "reject")}
                    sx={{ flex: 1 }}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="outlined"
                    color="neutral"
                    onClick={() => setIsValidationDialogOpen(false)}
                    sx={{ flex: 1 }}
                  >
                    Close
                  </Button>
                </Stack>
              </Stack>
            )}
          </DialogContent>
        </ModalDialog>
      </Modal>
    </Box>
  );
}