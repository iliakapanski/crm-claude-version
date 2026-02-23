import { useEffect, useState } from "react";
import { X, Bell } from "lucide-react";

interface NotificationData {
  id: string;
  clientName: string;
  orderType: string;
  phone: string;
}

interface WindowsNotificationProps {
  notification: NotificationData | null;
  onClose: () => void;
  onClick: () => void;
}

const ORDER_TYPE_LABELS: Record<string, string> = {
  new_order: "Новый заказ",
  facades_order: "Фасады",
  veneer_order: "Шпонирование",
  reclamation: "Рекламация",
  small_order: "Мелкий заказ",
};

export function WindowsNotification({ notification, onClose, onClick }: WindowsNotificationProps) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (notification) {
      setExiting(false);
      setVisible(true);
      const timer = setTimeout(() => handleClose(), 8000);
      return () => clearTimeout(timer);
    }
  }, [notification?.id]);

  const handleClose = () => {
    setExiting(true);
    setTimeout(() => {
      setVisible(false);
      onClose();
    }, 300);
  };

  if (!visible || !notification) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[9999] cursor-pointer select-none"
      style={{
        width: 340,
        transform: exiting ? 'translateY(120%)' : 'translateY(0)',
        transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
      onClick={() => { onClick(); handleClose(); }}
    >
      <div className="bg-card border border-border rounded-xl shadow-xl overflow-hidden">
        {/* Title bar */}
        <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-primary/5">
          <div className="flex items-center gap-2">
            <Bell className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-semibold text-primary">
              Новый заказ
            </span>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); handleClose(); }}
            className="text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded hover:bg-muted"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex gap-3 items-start">
          <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
            <Bell className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-foreground truncate">
              {notification.clientName}
            </div>
            <div className="text-xs text-primary mt-0.5">
              {ORDER_TYPE_LABELS[notification.orderType] ?? notification.orderType}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {notification.phone}
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-0.5 bg-muted">
          <div className="h-full bg-primary rounded-full" style={{
            animation: 'progress-drain 8s linear forwards',
          }} />
        </div>
      </div>

      <style>{`
        @keyframes progress-drain {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
}
