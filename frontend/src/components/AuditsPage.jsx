import { useState, useEffect } from 'react';
import { Shield, ShieldCheck, ShieldAlert, ShieldQuestion, Search, Clock, Cpu, Sparkles } from 'lucide-react';
import { getAllAudits } from '../utils/api';

const verdictConfig = {
  PASSED: { icon: ShieldCheck, color: '#22c55e', bg: 'rgba(34,197,94,0.1)', label: 'Passed' },
  BYZANTINE_FAULT: { icon: ShieldAlert, color: '#ef4444', bg: 'rgba(239,68,68,0.1)', label: 'Byzantine Fault' },
  INCONCLUSIVE: { icon: ShieldQuestion, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: 'Inconclusive' },
};

export default function AuditsPage() {
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterVerdict, setFilterVerdict] = useState('all');

  useEffect(() => {
    loadAudits();
  }, []);

  const loadAudits = async () => {
    try {
      setLoading(true);
      const audits = await getAllAudits();
      setAudits(audits);
    } catch (e) {
      console.error('Failed to load audits:', e);
    } finally {
      setLoading(false);
    }
  };

  const filtered = audits.filter(a => {
    if (filterVerdict !== 'all' && a.verdict !== filterVerdict) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      a.reasoning?.toLowerCase().includes(q) ||
      a.auditor_role?.toLowerCase().includes(q) ||
      String(a.block_index).includes(q)
    );
  });

  const stats = {
    total: audits.length,
    passed: audits.filter(a => a.verdict === 'PASSED').length,
    faults: audits.filter(a => a.verdict === 'BYZANTINE_FAULT').length,
    inconclusive: audits.filter(a => a.verdict === 'INCONCLUSIVE').length,
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">
            <Shield className="page-icon" size={28} />
            Byzantine Audit Reports
          </h2>
          <p className="page-subtitle">Dual-worker output comparison & fault detection across workflows</p>
        </div>
      </div>

      <div className="audit-stats-row">
        <div className="audit-stat" style={{ borderColor: '#22c55e' }}>
          <ShieldCheck size={20} color="#22c55e" />
          <span className="stat-num">{stats.passed}</span>
          <span className="stat-label">Passed</span>
        </div>
        <div className="audit-stat" style={{ borderColor: '#ef4444' }}>
          <ShieldAlert size={20} color="#ef4444" />
          <span className="stat-num">{stats.faults}</span>
          <span className="stat-label">Faults</span>
        </div>
        <div className="audit-stat" style={{ borderColor: '#f59e0b' }}>
          <ShieldQuestion size={20} color="#f59e0b" />
          <span className="stat-num">{stats.inconclusive}</span>
          <span className="stat-label">Inconclusive</span>
        </div>
        <div className="audit-stat" style={{ borderColor: '#6366f1' }}>
          <Shield size={20} color="#6366f1" />
          <span className="stat-num">{stats.total}</span>
          <span className="stat-label">Total</span>
        </div>
      </div>

      <div className="page-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search audits..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-buttons">
          {['all', 'PASSED', 'BYZANTINE_FAULT', 'INCONCLUSIVE'].map(v => (
            <button
              key={v}
              className={`filter-chip ${filterVerdict === v ? 'active' : ''}`}
              onClick={() => setFilterVerdict(v)}
            >
              {v === 'all' ? 'All' : verdictConfig[v]?.label || v}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading audits...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <Shield size={48} opacity={0.3} />
          <p>{search || filterVerdict !== 'all' ? 'No audits match your filters' : 'No audits yet. Execute workflows to generate audit reports.'}</p>
        </div>
      ) : (
        <div className="audits-list">
          {filtered.map((audit) => {
            const vc = verdictConfig[audit.verdict] || verdictConfig.INCONCLUSIVE;
            const VIcon = vc.icon;
            return (
              <div key={audit.id} className="audit-card">
                <div className="audit-card-header">
                  <div className="audit-badge-row">
                    <span className="audit-block-badge">BLOCK #{audit.block_index}</span>
                    <span className="verdict-badge" style={{ background: vc.bg, color: vc.color }}>
                      <VIcon size={14} />
                      {vc.label}
                    </span>
                  </div>
                  <span className="block-time">
                    <Clock size={12} />
                    {new Date(audit.created_at).toLocaleString()}
                  </span>
                </div>

                <div className="audit-body">
                  <div className="audit-meta-grid">
                    <div className="meta-item">
                      <Cpu size={13} />
                      <span>{audit.auditor_role}</span>
                    </div>
                    <div className="meta-item">
                      <span className="model-tag">{audit.auditor_model}</span>
                    </div>
                    <div className="meta-item">
                      <Sparkles size={13} />
                      <span>Distance: {audit.semantic_distance?.toFixed(4)}</span>
                    </div>
                  </div>
                  {audit.reasoning && (
                    <p className="audit-reasoning">{audit.reasoning}</p>
                  )}
                </div>

                <div className="audit-diffs">
                  {audit.diff_alpha && Object.keys(audit.diff_alpha).length > 0 && (
                    <div className="diff-box">
                      <span className="diff-box-label">Worker Alpha</span>
                      <pre>{JSON.stringify(audit.diff_alpha, null, 2)}</pre>
                    </div>
                  )}
                  {audit.diff_beta && Object.keys(audit.diff_beta).length > 0 && (
                    <div className="diff-box">
                      <span className="diff-box-label">Worker Beta</span>
                      <pre>{JSON.stringify(audit.diff_beta, null, 2)}</pre>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
