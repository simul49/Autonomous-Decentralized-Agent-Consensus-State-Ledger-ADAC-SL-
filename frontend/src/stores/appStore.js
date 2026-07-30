import { create } from 'zustand';

const useAppStore = create((set, get) => ({
  // Dashboard
  dashboard: null,
  dashboardLoading: false,

  // Workflows
  workflows: [],
  workflowsLoading: false,
  selectedWorkflow: null,

  // Blocks
  blocks: [],
  blocksLoading: false,

  // UI
  toasts: [],
  sidebarOpen: true,

  // WebSocket
  wsConnected: false,

  // Actions
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setWsConnected: (v) => set({ wsConnected: v }),

  addToast: (message, type = 'info') => {
    const id = Date.now();
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 5000);
  },

  setDashboard: (d) => set({ dashboard: d }),
  setWorkflows: (w) => set({ workflows: w }),
  setSelectedWorkflow: (w) => set({ selectedWorkflow: w }),
  setBlocks: (b) => set({ blocks: b }),
}));

export default useAppStore;
