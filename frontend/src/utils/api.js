const API = 'http://127.0.0.1:8001';

export async function fetchJSON(url, options = {}) {
  const res = await fetch(`${API}${url}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function getDashboard() { return fetchJSON('/api/dashboard'); }
export async function getWorkflows() { return fetchJSON('/api/workflows'); }
export async function createWorkflow(data) { return fetchJSON('/api/workflows', { method: 'POST', body: JSON.stringify(data) }); }
export async function getWorkflow(id) { return fetchJSON(`/api/workflows/${id}`); }
export async function deleteWorkflow(id) { return fetchJSON(`/api/workflows/${id}`, { method: 'DELETE' }); }
export async function executeWorkflow(id, data) { return fetchJSON(`/api/workflows/${id}/execute`, { method: 'POST', body: JSON.stringify(data) }); }
export async function getBlocks(id) { return fetchJSON(`/api/workflows/${id}/blocks`); }
export async function rollbackWorkflow(id, blockIndex) { return fetchJSON(`/api/workflows/${id}/rollback`, { method: 'POST', body: JSON.stringify({ target_block_index: blockIndex }) }); }
export async function validateChain(id) { return fetchJSON(`/api/workflows/${id}/validate`); }
export async function getAllBlocks() { return fetchJSON('/api/blocks'); }
export async function getAllAudits() { return fetchJSON('/api/audits'); }
export { API };
