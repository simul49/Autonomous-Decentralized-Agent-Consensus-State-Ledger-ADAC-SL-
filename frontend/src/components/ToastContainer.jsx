import useAppStore from '../stores/appStore';

export default function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);

  if (!toasts.length) return null;

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
