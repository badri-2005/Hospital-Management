import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2, CalendarDays, FileText, User, Users, Info, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { notificationService, type ApiError } from '@/services/api';
import { relativeDate, classNames } from '@/lib/utils';
import type { Notification, NotificationType } from '@/types';

const typeIcons: Record<NotificationType, typeof Bell> = {
  appointment: CalendarDays,
  report: FileText,
  profile: User,
  queue: Users,
  info: Info,
};

const typeStyles: Record<NotificationType, string> = {
  appointment: 'bg-teal-50 text-teal-600',
  report: 'bg-blue-50 text-blue-600',
  profile: 'bg-emerald-50 text-emerald-600',
  queue: 'bg-amber-50 text-amber-600',
  info: 'bg-slate-100 text-slate-600',
};

export function NotificationsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const data = await notificationService.getAll();
      setNotifications(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      addToast('success', 'All notifications marked as read.');
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update notifications.');
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update notification.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await notificationService.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      addToast('success', 'Notification deleted.');
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to delete notification.');
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const filtered = filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}.` : 'All caught up! No unread notifications.'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="w-4 h-4 mr-2" />
            Mark all as read
          </Button>
        )}
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={classNames(
              'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize',
              filter === f ? 'bg-teal-50 text-teal-700' : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            {f === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {/* Notifications */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((notif) => {
            const Icon = typeIcons[notif.type] || Bell;
            return (
              <Card
                key={notif.id}
                padding="md"
                className={classNames(
                  'transition-all hover:shadow-sm',
                  !notif.is_read && 'border-teal-200 bg-teal-50/30',
                )}
              >
                <div className="flex items-start gap-3">
                  <div className={classNames(
                    'flex items-center justify-center w-10 h-10 rounded-lg flex-shrink-0',
                    typeStyles[notif.type],
                  )}>
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className={classNames(
                        'text-sm text-slate-900',
                        !notif.is_read && 'font-semibold',
                      )}>
                        {notif.title}
                      </h3>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mt-0.5">{notif.message}</p>
                    <p className="text-xs text-slate-400 mt-1.5">{relativeDate(notif.created_at)}</p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!notif.is_read && (
                      <button
                        onClick={() => handleMarkRead(notif.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-teal-600 transition-colors"
                        title="Mark as read"
                      >
                        <CheckCheck className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(notif.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
