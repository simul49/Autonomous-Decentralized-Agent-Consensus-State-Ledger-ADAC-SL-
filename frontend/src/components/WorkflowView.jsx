import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Blocks, Zap, RefreshCw, ShieldCheck, CheckCircle,
  XCircle, AlertTriangle, Hash, Clock, HardDrive, ChevronRight,
  Loader2, RotateCcw, ExternalLink, ChevronDown, Activity, Trash2,
} from 'lucide-react';
import { getWorkflow, getBlocks, executeWorkflow, rollbackWorkflow, validateChain, deleteWorkflow } from '../utils/api';
import useAppStore from '../stores/appStore';
import ScoreGauge from './ScoreGauge';

export default function WorkflowView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useAppStore();
  const [wf, setWf] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [task, setTask] = useState('');
  const [showExecute, setShowExecute] = useState(false);
  const [validation, setValidation] = useState(null);
  const [expandedBlock, setExpandedBlock] = useState(null);

  const load = useCallback(async () => {
    try {
      const [w, b] = await Promise.all([getWorkflow(id), getBlocks(id)]);
      setWf(w); setBlocks(b);
    } catch (e) { addToast(String(e), 'error'); }
    setLoading(false);
  }, [id, addToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function handleExecute() {
    setExecuting(true);
    try {
      const result = await executeWorkflow(id, { task: task || 'Execute workflow task.' });
      await load();
      if (result.consensus_score >= 0.8) {
        addToast(`Committed: Block #${result.block_index} — ${(result.consensus_score * 100).toFixed(1)}% consensus`, 'success');
      } else {
        addToast(`Failed: ${(result.consensus_score * 100).toFixed(1)}% consensus — below threshold`, 'error');
      }
      setShowExecute(false); setTask('');
    } catch (e) { addToast(String(e), 'error'); }
    setExecuting(false);
  }

  async function handleRollback(index) {
    if (!confirm(`Rollback to block #${index}? All blocks after will be removed.`)) return;
    try {
      await rollbackWorkflow(id, index);
      addToast(`Rolled back to block #${index}`, 'success');
      await load();
    } catch (e) { addToast(String(e), 'error'); }
  }

  async function handleValidate() {
    try {
      const v = await validateChain(id);
      setValidation(v);
      addToast(v.valid ? 'Chain integrity verified' : `${v.tampered_blocks.length} blocks tampered`, v.valid ? 'success' : 'error');
    } catch (e) { addToast(String(e), 'error'); }
  }

  async function handleDelete() {
    if (!confirm(`Permanently delete workflow "${wf?.name}"?`)) return;
    try {
      await deleteWorkflow(id);
      addToast(`Deleted "${wf?.name}"`, 'success');
      navigate('/');
    } catch (e) { addToast(String(e), 'error'); }
  }

  if (loading) return <div style={{ padding: 60, textAlign: 'center', color: '#8888a0' }}>Loading...</div>;
  if (!wf) return <div style={{ padding: 60, textAlign: 'center', color: '#ef4444' }}>Workflow not found</div>;

  const statusColor = wf.execution_status === 'COMMITTED' ? '#22c55e' :
                       wf.execution_status === 'ROLLED_BACK' ? '#ef4444' :
                       wf.execution_status === 'VOTING' ? '#f59e0b' : '#6366f1';

  return (
    <div>
      {/* Back & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button onClick={() => navigate('/')} className="btn btn-secondary btn-icon">
          <ArrowLeft size={18} />
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f0f0f5' }}>{wf.name}</h1>
            <span className="badge" style={{ background: `${statusColor}18`, color: statusColor }}>
              {wf.execution_status}
            </span>
          </div>
          <p style={{ fontSize: 12, color: '#5a5a72', marginTop: 2 }} className="mono">
            {wf.workflow_id}
          </p>
        </div>
        <button onClick={() => setShowExecute(true)} className="btn btn-primary btn-sm">
          <Zap size={14} /> Execute
        </button>
        <button onClick={handleValidate} className="btn btn-secondary btn-sm">
          <ShieldCheck size={14} /> Validate Chain
        </button>
        <button onClick={handleDelete} className="btn btn-secondary btn-sm" style={{ color: '#ef4444' }}>
          <Trash2 size={14} />
        </button>
      </div>

      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
        <MiniStat label="Blocks" value={wf.block_count} icon={Blocks} color="#6366f1" />
        <MiniStat label="Consensus" value={`${(wf.consensus_score * 100).toFixed(1)}%`} icon={Activity} color="#22c55e" />
        <MiniStat label="Status" value={wf.execution_status} icon={ShieldCheck} color={statusColor} />
        <MiniStat label="Branch" value={`${wf.active_branch_hash?.slice(0, 8)}...`} icon={Hash} color="#06b6d4" mono />
        <MiniStat label="Created" value={new Date(wf.created_at).toLocaleDateString()} icon={Clock} color="#8888a0" />
      </div>

      {/* Validation Result */}
      {validation && (
        <div className="glass" style={{
          padding: 14, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10,
          background: validation.valid ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
          border: `1px solid ${validation.valid ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
        }}>
          {validation.valid ? <CheckCircle size={18} color="#22c55e" /> : <XCircle size={18} color="#ef4444" />}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: validation.valid ? '#22c55e' : '#ef4444' }}>
              {validation.valid ? 'Chain Valid — Merkle integrity confirmed' : 'Chain Invalid — Tampering detected'}
            </div>
            <div style={{ fontSize: 11, color: '#8888a0' }}>
              {validation.block_count} blocks &middot; Root: {validation.root_hash?.slice(0, 12)}...
              {!validation.valid && <span style={{ color: '#ef4444' }}> &middot; Tampered: {validation.tampered_blocks?.join(', ')}</span>}
            </div>
          </div>
          <button onClick={() => setValidation(null)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#8888a0', cursor: 'pointer', fontSize: 18 }}>&times;</button>
        </div>
      )}

      {/* Blocks - Merkle DAG Visualization */}
      <h3 style={{ fontSize: 14, fontWeight: 600, color: '#8888a0', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
        Merkle-DAG Block Chain
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {blocks.length === 0 && (
          <div className="glass" style={{ padding: 32, textAlign: 'center', color: '#5a5a72' }}>
            <Blocks size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
            <p style={{ fontSize: 13 }}>No blocks in this workflow</p>
          </div>
        )}
        {blocks.map((block, i) => {
          const isExpanded = expandedBlock === block.block_index;
          return (
            <div key={block.block_index} className="glass" style={{
              padding: 0, overflow: 'hidden',
              borderLeft: `3px solid ${block.block_index === 0 ? '#6366f1' : '#06b6d4'}`,
            }}>
              {/* Block Header */}
              <div
                onClick={() => setExpandedBlock(isExpanded ? null : block.block_index)}
                style={{
                  padding: '12px 16px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 12,
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                <div style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: block.block_index === 0 ? 'rgba(99,102,241,0.15)' : 'rgba(6,182,212,0.1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: 13,
                  color: block.block_index === 0 ? '#6366f1' : '#06b6d4',
                }}>
                  {block.block_index}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="mono" style={{ fontSize: 11, color: '#5a5a72', marginBottom: 2 }}>
                    Hash: {block.current_hash?.slice(0, 24)}...
                  </div>
                  <div style={{ display: 'flex', gap: 16, fontSize: 11 }}>
                    <span style={{ color: '#8888a0' }}>Agent: <strong style={{ color: '#a5b4fc' }}>{block.agent_id}</strong></span>
                    <span style={{ color: '#5a5a72' }}>{block.agent_model || 'genesis'}</span>
                    <span style={{ color: '#5a5a72' }}>{new Date(block.created_at).toLocaleTimeString()}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {block.block_index > 0 && (
                    <button onClick={(e) => { e.stopPropagation(); handleRollback(block.block_index - 1); }}
                      className="btn btn-secondary btn-xs" data-tooltip="Rollback here"
                      style={{ color: '#f59e0b', fontSize: 10 }}>
                      <RotateCcw size={12} />
                    </button>
                  )}
                  <ChevronDown size={16} color="#5a5a72" style={{
                    transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s',
                  }} />
                </div>
              </div>

              {/* Block Detail */}
              {isExpanded && (
                <div style={{
                  padding: '0 16px 16px', borderTop: '1px solid rgba(255,255,255,0.06)',
                  animation: 'fadeIn 0.2s ease',
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                    <div>
                      <Label>Parent Hash</Label>
                      <div className="mono hash-text" style={{ background: 'rgba(255,255,255,0.03)', padding: 8, borderRadius: 6 }}>
                        {block.parent_hash}
                      </div>
                    </div>
                    <div>
                      <Label>Current Hash</Label>
                      <div className="mono hash-text" style={{ background: 'rgba(255,255,255,0.03)', padding: 8, borderRadius: 6 }}>
                        {block.current_hash}
                      </div>
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Label>State Diff</Label>
                    <pre style={{
                      background: 'rgba(255,255,255,0.03)',
                      padding: 12, borderRadius: 8,
                      fontSize: 11, lineHeight: 1.6,
                      overflow: 'auto', maxHeight: 200,
                      color: '#a5b4fc',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}>
                      {JSON.stringify(block.state_diff, null, 2)}
                    </pre>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 11, color: '#5a5a72' }}>
                    Signature: <span className="mono">{block.signature?.slice(0, 20)}...</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Execute Modal */}
      {showExecute && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
        }} onClick={() => setShowExecute(false)}>
          <div className="glass" style={{ padding: 24, minWidth: 450, animation: 'scaleIn 0.2s ease' }}
            onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: '#f0f0f5' }}>
              Execute Workflow — {wf.name}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: 13, color: '#8888a0' }}>
                This will trigger the full consensus pipeline:
              </p>
              <PipelineFlow />
              <textarea className="input-field" placeholder="Describe the task for multi-agent execution..."
                value={task} onChange={(e) => setTask(e.target.value)} rows={3} autoFocus />
              <button className="btn btn-primary" onClick={handleExecute} disabled={executing}>
                {executing ? <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Executing...</>
                 : <><Zap size={14} /> Execute with Full Consensus Pipeline</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, icon: Icon, color, mono }) {
  return (
    <div className="glass" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
      <Icon size={16} color={color} style={{ opacity: 0.7 }} />
      <div>
        <div style={{ fontSize: 11, color: '#5a5a72' }}>{label}</div>
        <div style={{
          fontSize: mono ? 12 : 16, fontWeight: 700, color: '#f0f0f5',
          fontFamily: mono ? 'JetBrains Mono, monospace' : 'inherit',
        }}>{value}</div>
      </div>
    </div>
  );
}

function Label({ children }) {
  return <div style={{ fontSize: 10, fontWeight: 600, color: '#5a5a72', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{children}</div>;
}

function PipelineFlow() {
  const nodes = [
    { label: 'State Ingestion', icon: HardDrive, color: '#6366f1' },
    { label: 'Dual Execution', icon: Zap, color: '#f59e0b' },
    { label: 'Byzantine Audit', icon: ShieldCheck, color: '#06b6d4' },
    { label: 'Consensus Commit', icon: CheckCircle, color: '#22c55e' },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '8px 0' }}>
      {nodes.map((n, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '5px 12px', borderRadius: 20,
            background: `${n.color}15`, border: `1px solid ${n.color}30`,
            fontSize: 11, fontWeight: 600, color: n.color,
          }}>
            <n.icon size={12} />
            {n.label}
          </div>
          {i < nodes.length - 1 && <ChevronRight size={12} color="#5a5a72" />}
        </div>
      ))}
    </div>
  );
}
