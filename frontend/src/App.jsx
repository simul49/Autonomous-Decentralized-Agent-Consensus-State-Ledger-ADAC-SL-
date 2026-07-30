import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import BlocksPage from './components/BlocksPage';
import AuditsPage from './components/AuditsPage';
import WorkflowView from './components/WorkflowView';
import ToastContainer from './components/ToastContainer';
import useAppStore from './stores/appStore';

export default function App() {
  const { wsConnected, addToast, setWsConnected } = useAppStore();
  const wsRef = useRef(null);
  const reconnectRef = useRef(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    try {
      const ws = new WebSocket('ws://127.0.0.1:8001/api/ws');
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
        if (reconnectRef.current) clearInterval(reconnectRef.current);
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'execution_update') {
            addToast(data.message || 'Execution progress updated', 'info');
          }
        } catch { /* ignore parse errors */ }
      };
      ws.onerror = () => { ws.close(); };
      ws.onclose = () => {
        setWsConnected(false);
        if (!reconnectRef.current) {
          reconnectRef.current = setInterval(connect, 5000);
        }
      };
    } catch { /* ignore */ }
  }, [setWsConnected, addToast]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearInterval(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/blocks" element={<BlocksPage />} />
            <Route path="/audits" element={<AuditsPage />} />
            <Route path="/workflow/:id" element={<WorkflowView />} />
          </Routes>
        </main>
        <ToastContainer />
      </div>
    </BrowserRouter>
  );
}
