import React from 'react';
import { Box } from '@mui/joy';

interface AnnotatorStat {
  id: string;
  name: string;
  total: number;
  not_started: number;
  in_progress: number;
  annotation_complete: number;
  ready_for_qa: number;
  qa_approve: number;
  rework: number;
  completion_rate: number;
}

interface AnnotatorsProgressProps {
  annotatorStats: AnnotatorStat[];
}

const AnnotatorsProgress: React.FC<AnnotatorsProgressProps> = ({ annotatorStats }) => {
  const totals = annotatorStats.reduce((acc, a) => ({
    total: acc.total + a.total,
    not_started: acc.not_started + a.not_started,
    in_progress: acc.in_progress + a.in_progress,
    annotation_complete: acc.annotation_complete + a.annotation_complete,
    ready_for_qa: acc.ready_for_qa + a.ready_for_qa,
    qa_approve: acc.qa_approve + a.qa_approve,
    rework: acc.rework + a.rework,
  }), {
    total: 0,
    not_started: 0,
    in_progress: 0,
    annotation_complete: 0,
    ready_for_qa: 0,
    qa_approve: 0,
    rework: 0,
  });
  
  const overallCompletionRate = totals.total > 0 ? Math.round((totals.qa_approve / totals.total) * 100) : 0;

  return (
    <table style={{ width: '100%', fontSize: 12 }}>
      <thead>
        <tr style={{ borderBottom: '1px solid #eee', backgroundColor: '#eee' }}>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Annotator</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Total Assigned</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Not Started</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>In Progress</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Completed</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Ready for QA</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>QA Approved</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Rework</th>
          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Overall Progress</th>
        </tr>
      </thead>
      <tbody>
        {annotatorStats.map(a => (
          <tr key={a.id}>
            <td style={{ padding: '8px', fontWeight: 500 }}>{a.name}</td>
            <td style={{ textAlign: 'center' }}>{a.total}</td>
            <td style={{ textAlign: 'center' }}>{a.not_started}</td>
            <td style={{ textAlign: 'center' }}>{a.in_progress}</td>
            <td style={{ textAlign: 'center' }}>{a.annotation_complete}</td>
            <td style={{ textAlign: 'center' }}>{a.ready_for_qa}</td>
            <td style={{ textAlign: 'center' }}>{a.qa_approve}</td>
            <td style={{ textAlign: 'center' }}>{a.rework}</td>
            <td style={{ textAlign: 'center' }}>{Math.round(a.completion_rate*100)}%</td>
          </tr>
        ))}
        {annotatorStats.length > 0 && (
          <tr style={{ borderTop: '2px solid #ddd', backgroundColor: '#f5f5f5', fontWeight: 600 }}>
            <td style={{ padding: '8px', fontWeight: 700 }}>TOTAL</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.total}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.not_started}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.in_progress}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.annotation_complete}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.ready_for_qa}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.qa_approve}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{totals.rework}</td>
            <td style={{ textAlign: 'center', fontWeight: 600 }}>{overallCompletionRate}%</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default AnnotatorsProgress;