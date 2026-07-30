import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Blocks, Activity, ShieldCheck, Workflow,
  Plus, Zap, RefreshCw, Trash2, Play, ExternalLink, Loader2, ArrowRight
} from 'lucide-react';
import { getDashboard, getWorkflows, createWorkflow, deleteWorkflow, executeWorkflow } from '../utils/api';
import useAppStore from '../stores/appStore';
import ScoreGauge from './ScoreGauge';

export default function Dashboard() {
  const navigate = useNavigate();
  const { dashboard, setDashboard, workflows, setWorkflows, addToast } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [executeMode, setExecuteMode] = useState(null);
  const [newTask, setNewTask] = useState('');
  const [executing, setExecuting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, w] = await Promise.all([getDashboard(), getWorkflows()]);
      setDashboard(d);
      setWorkflows(w);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [setDashboard, setWorkflows]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function handleCreate() {
    if (!newName.trim()) return;
    try {
      const wf = await createWorkflow({ name: newName, description: newDesc, initial_state: {} });
      addToast(`Workflow "${wf.name}" created`, 'success');
      setShowCreate(false); setNewName(''); setNewDesc('');
      load();
    } catch (e) { addToast(String(e), 'error'); }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete "${name}"?`)) return;
    try {
      await deleteWorkflow(id);
      addToast(`"${name}" deleted`, 'success');
      load();
    } catch (e) { addToast(String(e), 'error'); }
  }

  async function handleExecute(id) {
    setExecuting(true);
    try {
      const result = await executeWorkflow(id, {
        task: newTask || 'Execute this workflow task with autonomous reasoning.',
        context: {}
      });
      await load();
      if (result.consensus_score >= 0.8) {
        addToast(`Consensus: ${(result.consensus_score * 100).toFixed(1)}% — Committed`, 'success');
      } else {
        addToast(`Consensus Failed: ${(result.consensus_score * 100).toFixed(1)}%`, 'error');
      }
    } catch (e) { addToast(String(e), 'error'); }
    setExecuting(false); setExecuteMode(null); setNewTask('');
  }

  if (loading) return <DashboardLoader />;

  const d = dashboard || {};
  const wfs = workflows || [];

  return (
    <div>
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h1 className="section-title">Consensus Dashboard</h1>
          <p className="section-subtitle">Autonomous Decentralized Agent Consensus & State Ledger</p>
        </div>
        <div className="dashboard-actions">
          <button onClick={load} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
            <Plus size={14} /> New Workflow
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <StatCard icon={Workflow} label="Total Workflows" value={d.total_workflows || 0} color="#6366f1" />
        <StatCard icon={Blocks} label="Merkle Blocks" value={d.total_blocks || 0} color="#06b6d4" link="/blocks" />
        <StatCard icon={Activity} label="Active" value={d.active_workflows || 0} color="#22c55e" />
        <StatCard icon={ShieldCheck} label="Byzantine Faults" value={d.byzantine_faults || 0} color="#f59e0b" link="/audits" />
      </div>

      <div className="dashboard-grid">
        {/* Workflow List */}
        <div className="dashboard-main">
          <h2 className="section-heading">Workflows</h2>
          <div className="workflow-list">
            {wfs.length === 0 && (
              <div className="glass empty-box">
                <Blocks size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
                <p>No workflows yet</p>
                <small>Create your first workflow to get started</small>
              </div>
            )}
            {wfs.map((wf) => (
              <WorkflowCard
                key={wf.workflow_id}
                wf={wf}
                onView={() => navigate(`/workflow/${wf.workflow_id}`)}
                onDelete={() => handleDelete(wf.workflow_id, wf.name)}
                onExecute={() => { setExecuteMode(wf.workflow_id); setNewTask(''); }}
              />
            ))}
          </div>
        </div>

        {/* Consensus Gauge + Quick Links */}
        <div className="dashboard-side">
          <div className="glass gauge-card">
            <h3 className="gauge-title">Avg Consensus Score</h3>
            <ScoreGauge score={d.avg_consensus_score || 0} size={150} />
            <div className="gauge-stats">
              <div className="gauge-row">
                <span>Blocks</span>
                <span className="gauge-val">{d.total_blocks || 0}</span>
              </div>
              <div className="gauge-row">
                <span>Recent Audits</span>
                <span className="gauge-val">{(d.recent_audits || []).length}</span>
              </div>
              <div className="gauge-row">
                <span>Faults</span>
                <span className={`gauge-val ${(d.byzantine_faults || 0) > 0 ? 'text-danger' : 'text-success'}`}>
                  {d.byzantine_faults || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Navigation Cards */}
          <div className="quick-links">
            <button className="glass quick-link-card" onClick={() => navigate('/blocks')}>
              <Blocks size={20} color="#6366f1" />
              <div className="quick-link-text">
                <span className="quick-link-label">Merkle DAG</span>
                <span className="quick-link-desc">View all chained blocks</span>
              </div>
              <ArrowRight size={16} color="#5a5a72" />
            </button>
            <button className="glass quick-link-card" onClick={() => navigate('/audits')}>
              <ShieldCheck size={20} color="#22c55e" />
              <div className="quick-link-text">
                <span className="quick-link-label">Audit Reports</span>
                <span className="quick-link-desc">Byzantine fault detection</span>
              </div>
              <ArrowRight size={16} color="#5a5a72" />
            </button>
          </div>
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <Modal onClose={() => setShowCreate(false)} title="Create New Workflow">
          <div className="modal-form">
            <input className="input-field" placeholder="Workflow Name" value={newName}
              onChange={(e) => setNewName(e.target.value)} autoFocus />
            <textarea className="input-field" placeholder="Description (optional)" value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)} rows={3} />
            <button className="btn btn-primary" onClick={handleCreate}>
              <Plus size={14} /> Create
            </button>
          </div>
        </Modal>
      )}

      {/* Execute Modal */}
      {executeMode && (
        <Modal onClose={() => { setExecuteMode(null); setNewTask(''); }} title="Execute Workflow">
          <div className="modal-form">
            <p className="modal-hint">Enter a task for the agent consensus engine:</p>
            <textarea className="input-field" placeholder="Describe the task for multi-agent execution..."
              value={newTask} onChange={(e) => setNewTask(e.target.value)} rows={4} autoFocus />
            <button className="btn btn-primary" onClick={() => handleExecute(executeMode)} disabled={executing}>
              {executing ? <><Loader2 size={14} className="spin-icon" /> Executing...</>
               : <><Zap size={14} /> Execute with Consensus</>}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, link }) {
  const navigate = useNavigate();
  return (
    <div
      className={`glass stat-card ${link ? 'stat-clickable' : ''}`}
      onClick={link ? () => navigate(link) : undefined}
    >
      <div className="stat-card-inner">
        <div className="stat-icon-box" style={{ background: `${color}15` }}>
          <Icon size={20} color={color} />
        </div>
        <div>
          <div className="stat-value">{value}</div>
          <div className="stat-label">{label}</div>
        </div>
      </div>
    </div>
  );
}

function WorkflowCard({ wf, onView, onDelete, onExecute }) {
  const statusColor =
    wf.execution_status === 'COMMITTED' ? '#22c55e' :
    wf.execution_status === 'ROLLED_BACK' ? '#ef4444' :
    wf.execution_status === 'VOTING' ? '#f59e0b' : '#6366f1';
  return (
    <div className="glass workflow-card">
      <div className="workflow-card-body">
        <div className="workflow-info">
          <div className="workflow-title-row">
            <h4>{wf.name}</h4>
            <span className="status-badge" style={{ background: `${statusColor}18`, color: statusColor }}>
              {wf.execution_status}
            </span>
          </div>
          <p className="workflow-meta">
            Blocks: {wf.block_count} &middot; Score: {(wf.consensus_score * 100).toFixed(1)}% &middot; <code className="mono">{wf.workflow_id}</code>
          </p>
        </div>
        <div className="workflow-actions">
          <button onClick={onExecute} className="btn-icon-sm" title="Execute">
            <Play size={13} />
          </button>
          <button onClick={onView} className="btn-icon-sm" title="View">
            <ExternalLink size={13} />
          </button>
          <button onClick={onDelete} className="btn-icon-sm danger" title="Delete">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Modal({ children, onClose, title }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="glass modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{title}</h3>
        {children}
      </div>
    </div>
  );
}

function DashboardLoader() {
  return (
    <div className="page-loader">
      <div className="loader-pulse" />
      <p>Loading Consensus Ledger...</p>
    </div>
  );
}
