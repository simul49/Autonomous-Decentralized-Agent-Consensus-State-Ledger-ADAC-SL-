import { useState, useEffect } from 'react';
import { Boxes, Copy, Check, Link, Clock, Hash, Cpu, Search, ArrowUpDown } from 'lucide-react';
import { getAllBlocks } from '../utils/api';

export default function BlocksPage() {
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(null);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');

  useEffect(() => {
    loadBlocks();
  }, []);

  const loadBlocks = async () => {
    try {
      setLoading(true);
      const blocks = await getAllBlocks();
      setBlocks(blocks);
    } catch (e) {
      console.error('Failed to load blocks:', e);
    } finally {
      setLoading(false);
    }
  };

  const copyHash = (hash, id) => {
    navigator.clipboard.writeText(hash);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const sorted = [...blocks]
    .filter(b => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        b.current_hash?.toLowerCase().includes(q) ||
        b.parent_hash?.toLowerCase().includes(q) ||
        b.agent_id?.toLowerCase().includes(q) ||
        String(b.block_index).includes(q)
      );
    })
    .sort((a, b) => sortOrder === 'desc' ? b.block_index - a.block_index : a.block_index - b.block_index);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">
            <Boxes className="page-icon" size={28} />
            Merkle DAG Ledger
          </h2>
          <p className="page-subtitle">SHA-256 chained block history across all workflows</p>
        </div>
      </div>

      <div className="page-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by hash, agent, or index..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button
          className="btn-icon"
          onClick={() => setSortOrder(s => s === 'desc' ? 'asc' : 'desc')}
          title="Toggle sort order"
        >
          <ArrowUpDown size={16} />
          <span>Index {sortOrder === 'desc' ? '↓' : '↑'}</span>
        </button>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading blocks...</p>
        </div>
      ) : sorted.length === 0 ? (
        <div className="empty-state">
          <Boxes size={48} opacity={0.3} />
          <p>{search ? 'No blocks match your search' : 'No blocks yet. Create a workflow to start the ledger.'}</p>
        </div>
      ) : (
        <div className="blocks-grid">
          {sorted.map((block) => (
            <div key={block.id} className="block-card">
              <div className="block-card-header">
                <span className="block-badge">BLOCK #{block.block_index}</span>
                <span className="block-time">
                  <Clock size={12} />
                  {new Date(block.created_at).toLocaleTimeString()}
                </span>
              </div>

              <div className="block-chain-viz">
                <div className="chain-node">
                  <Hash size={14} />
                  <div className="hash-line">
                    <span className="hash-label">Parent</span>
                    <code
                      className="hash-value clickable"
                      onClick={() => copyHash(block.parent_hash, `p-${block.id}`)}
                    >
                      {block.parent_hash?.slice(0, 12)}...{block.parent_hash?.slice(-8)}
                      {copied === `p-${block.id}` ? <Check size={12} className="copy-ok" /> : <Copy size={12} className="copy-icon" />}
                    </code>
                  </div>
                </div>
                <Link size={16} className="chain-link-icon" />
                <div className="chain-node">
                  <Hash size={14} />
                  <div className="hash-line">
                    <span className="hash-label">Current</span>
                    <code
                      className="hash-value clickable"
                      onClick={() => copyHash(block.current_hash, `c-${block.id}`)}
                    >
                      {block.current_hash?.slice(0, 12)}...{block.current_hash?.slice(-8)}
                      {copied === `c-${block.id}` ? <Check size={12} className="copy-ok" /> : <Copy size={12} className="copy-icon" />}
                    </code>
                  </div>
                </div>
              </div>

              <div className="block-meta">
                <div className="meta-item">
                  <Cpu size={13} />
                  <span>{block.agent_id}</span>
                </div>
                <div className="meta-item">
                  <span className="model-tag">{block.agent_model}</span>
                </div>
              </div>

              {block.state_diff && Object.keys(block.state_diff).length > 0 && (
                <div className="block-state-diff">
                  <span className="diff-label">State Diff</span>
                  <pre className="diff-preview">{JSON.stringify(block.state_diff, null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
