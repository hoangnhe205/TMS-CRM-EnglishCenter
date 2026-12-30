import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import {
  fetchMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/api';
import { formatDateTime } from '../constants/roles';

const CHANNEL_STYLE = {
  ZALO_ZNS: 'bg-sky-100 text-sky-700',
  EMAIL: 'bg-amber-100 text-amber-800',
  SMS: 'bg-purple-100 text-purple-700',
  IN_APP: 'bg-slate-100 text-slate-700',
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchMyNotifications();
      setItems(res.data.items || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 25000);
    const onRefresh = () => loadNotifications();
    window.addEventListener('notifications:refresh', onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications:refresh', onRefresh);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleMarkOne = async (item) => {
    if (item.IsRead) return;
    try {
      await markNotificationAsRead(item.NotificationID);
      await loadNotifications();
    } catch {
      // silent
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsAsRead();
      await loadNotifications();
    } catch {
      // silent
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
        aria-label="Thông báo"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <p className="text-xs font-bold text-slate-900">Thông báo ({unreadCount} chưa đọc)</p>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Đọc tất cả
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Chưa có thông báo nào.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.NotificationID}
                  onClick={() => handleMarkOne(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                    n.IsRead ? 'opacity-70' : 'bg-indigo-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        CHANNEL_STYLE[n.Channel] || CHANNEL_STYLE.IN_APP
                      }`}
                    >
                      {n.Channel}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatDateTime(n.SentAt)}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-900">{n.Title}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{n.Message}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
