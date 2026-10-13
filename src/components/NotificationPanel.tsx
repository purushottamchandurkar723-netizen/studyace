/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Bell, 
  X, 
  Check, 
  CheckCheck, 
  Send, 
  Trash2, 
  ExternalLink, 
  Sparkles, 
  Calendar, 
  BookOpen, 
  AlertCircle, 
  Zap, 
  ShieldCheck,
  Plus,
  Edit3
} from 'lucide-react';
import { AppNotification } from '../types';
import { 
  markNotificationAsRead, 
  markAllNotificationsAsRead, 
  sendNotification, 
  deleteNotification,
  updateNotification,
  requestBrowserNotificationPermission 
} from '../services/notificationService';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Screen } from '../App';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  unreadCount: number;
  navigateTo: (s: Screen) => void;
  showToast: (msg: string) => void;
}

export default function NotificationPanel({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  navigateTo,
  showToast
}: NotificationPanelProps) {
  const { user, profile } = useAuth();
  const isStaff = profile?.role === 'owner' || profile?.role === 'teacher';

  const [activeTab, setActiveTab] = useState<'feed' | 'send'>('feed');

  // Form states for sending broadcast
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newType, setNewType] = useState<AppNotification['type']>('announcement');
  const [newAudience, setNewAudience] = useState<AppNotification['targetAudience']>('all');
  const [newActionUrl, setNewActionUrl] = useState('');
  const [newActionLabel, setNewActionLabel] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [editingNotificationId, setEditingNotificationId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStartEdit = (item: AppNotification, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNotificationId(item.id);
    setNewTitle(item.title);
    setNewMessage(item.message);
    setNewType(item.type);
    setNewAudience(item.targetAudience);
    setNewActionUrl(item.actionUrl || '');
    setNewActionLabel(item.actionLabel || '');
    setActiveTab('send');
  };

  const handleCancelEdit = () => {
    setEditingNotificationId(null);
    setNewTitle('');
    setNewMessage('');
    setNewActionUrl('');
    setNewActionLabel('');
    setActiveTab('feed');
  };

  const handleMarkAllRead = () => {
    markAllNotificationsAsRead(notifications, user?.uid);
    showToast('All notifications marked as read');
  };

  const handleNotificationClick = (item: AppNotification) => {
    markNotificationAsRead(item.id, user?.uid);
    if (item.actionUrl) {
      onClose();
      navigateTo(item.actionUrl as Screen);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteNotification(id);
      showToast('Notification deleted');
      if (editingNotificationId === id) {
        handleCancelEdit();
      }
    } catch (err: any) {
      showToast('❌ ' + err.message);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) {
      showToast('Please provide a title and message');
      return;
    }

    setIsSending(true);
    try {
      if (editingNotificationId) {
        await updateNotification(editingNotificationId, {
          title: newTitle.trim(),
          message: newMessage.trim(),
          type: newType,
          targetAudience: newAudience,
          actionUrl: newActionUrl.trim() || undefined,
          actionLabel: newActionLabel.trim() || (newActionUrl ? 'View' : undefined)
        });
        showToast('✏️ Broadcast updated successfully!');
      } else {
        await sendNotification({
          title: newTitle.trim(),
          message: newMessage.trim(),
          type: newType,
          targetAudience: newAudience,
          actionUrl: newActionUrl.trim() || undefined,
          actionLabel: newActionLabel.trim() || (newActionUrl ? 'View' : undefined),
          senderName: profile?.name || user?.displayName || 'Academic Admin',
          senderRole: profile?.role === 'teacher' ? 'teacher' : 'owner'
        });
        showToast('📢 Notification broadcasted successfully to all students!');
      }

      setEditingNotificationId(null);
      setNewTitle('');
      setNewMessage('');
      setNewActionUrl('');
      setNewActionLabel('');
      setActiveTab('feed');
    } catch (err: any) {
      showToast('❌ ' + err.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleEnablePush = async () => {
    const granted = await requestBrowserNotificationPermission();
    if (granted) {
      showToast('🔔 Browser notifications enabled!');
    } else {
      showToast('Browser notifications permission was not granted');
    }
  };

  const getTypeIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'exam':
        return <Calendar className="w-4 h-4 text-rose-500" />;
      case 'reminder':
        return <Zap className="w-4 h-4 text-amber-500" />;
      case 'update':
        return <BookOpen className="w-4 h-4 text-blue-500" />;
      case 'streak':
        return <Sparkles className="w-4 h-4 text-orange" />;
      default:
        return <Bell className="w-4 h-4 text-orange" />;
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-start justify-end sm:p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="w-full sm:max-w-[440px] h-full sm:h-[88vh] bg-surface sm:rounded-[28px] border border-border shadow-2xl flex flex-col overflow-hidden animate-slideLeft"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-border bg-surface2/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-lt text-orange flex items-center justify-center border border-orange-mid/30">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold font-display text-ink">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-orange text-white rounded-full">
                    {unreadCount} New
                  </span>
                )}
              </div>
              <p className="text-[11px] text-ink3">Broadcasts & academic announcements</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-surface3 border border-border flex items-center justify-center text-ink3 hover:text-ink cursor-pointer transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher (Visible to Staff/Owner to Send Broadcasts) */}
        {isStaff && (
          <div className="px-4 pt-3 flex gap-2 border-b border-border bg-surface2/20">
            <button
              onClick={() => setActiveTab('feed')}
              className={cn(
                "pb-2.5 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer",
                activeTab === 'feed'
                  ? "border-orange text-orange font-bold"
                  : "border-transparent text-ink3 hover:text-ink"
              )}
            >
              Inbox ({notifications.length})
            </button>
            <button
              onClick={() => setActiveTab('send')}
              className={cn(
                "pb-2.5 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === 'send'
                  ? "border-orange text-orange font-bold"
                  : "border-transparent text-ink3 hover:text-ink"
              )}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Broadcast New</span>
            </button>
          </div>
        )}

        {/* Action Bar (Mark All As Read & Push Permission) */}
        {activeTab === 'feed' && (
          <div className="px-4 py-2 border-b border-border bg-surface flex items-center justify-between text-[11px]">
            <button
              onClick={handleEnablePush}
              className="text-ink3 hover:text-orange flex items-center gap-1 font-semibold cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Enable Device Alerts</span>
            </button>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-orange hover:text-orange-dark flex items-center gap-1 font-bold cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
            )}
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeTab === 'feed' ? (
            notifications.length === 0 ? (
              <div className="py-20 text-center space-y-3 text-ink3">
                <Bell className="w-10 h-10 mx-auto opacity-30" />
                <p className="text-xs font-medium">You are all caught up! No notifications.</p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={cn(
                    "p-3.5 rounded-2xl border transition-all text-left relative group cursor-pointer",
                    !item.read 
                      ? "bg-orange-lt/30 border-orange-mid/40 shadow-xs" 
                      : "bg-surface2/40 border-border hover:bg-surface2/80"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      {getTypeIcon(item.type)}
                    </div>

                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-ink truncate">{item.title}</h4>
                        {!item.read && (
                          <span className="w-2 h-2 rounded-full bg-orange shrink-0 animate-pulse"></span>
                        )}
                      </div>

                      <p className="text-[11px] text-ink2 mt-1 line-clamp-3 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between text-[10px] text-ink3">
                        <span className="font-semibold text-ink2">{item.senderName}</span>
                        <span>{new Date(item.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      </div>

                      {item.actionUrl && (
                        <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center gap-1 text-[11px] font-bold text-orange hover:underline">
                          <span>{item.actionLabel || 'Go to page'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      )}
                    </div>

                    {/* Staff actions: Edit & Delete */}
                    {isStaff && (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 absolute top-2 right-2">
                        <button
                          onClick={(e) => handleStartEdit(item, e)}
                          className="p-1.5 rounded-lg text-ink3 hover:text-orange hover:bg-surface cursor-pointer"
                          title="Edit Broadcast"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(item.id, e)}
                          className="p-1.5 rounded-lg text-ink3 hover:text-red-500 hover:bg-surface cursor-pointer"
                          title="Delete Broadcast"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )
          ) : (
            /* SEND BROADCAST TAB */
            <form onSubmit={handleSendBroadcast} className="space-y-4 text-left">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
                  Notification Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. CBSE 2026 Mathematics Blueprint Released"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  required
                  maxLength={150}
                  className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden focus:border-orange"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
                  Announcement Message *
                </label>
                <textarea
                  rows={3}
                  placeholder="Provide concise details for students..."
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  required
                  maxLength={500}
                  className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden focus:border-orange resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">Category</label>
                  <select
                    value={newType}
                    onChange={e => setNewType(e.target.value as any)}
                    className="w-full bg-surface2 border border-border rounded-xl px-2.5 py-2 text-xs text-ink mt-1 focus:outline-hidden"
                  >
                    <option value="announcement">📢 Announcement</option>
                    <option value="exam">📅 Exam DateSheet</option>
                    <option value="reminder">⚡ Study Reminder</option>
                    <option value="update">📄 Material Update</option>
                    <option value="streak">🔥 Streak Motivation</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">Audience</label>
                  <select
                    value={newAudience}
                    onChange={e => setNewAudience(e.target.value as any)}
                    className="w-full bg-surface2 border border-border rounded-xl px-2.5 py-2 text-xs text-ink mt-1 focus:outline-hidden"
                  >
                    <option value="all">All Students</option>
                    <option value="class10">Class 10 Only</option>
                    <option value="pro">Pro Scholars</option>
                    <option value="infinity">Infinity VIPs</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">Navigation Target</label>
                  <select
                    value={newActionUrl}
                    onChange={e => setNewActionUrl(e.target.value)}
                    className="w-full bg-surface2 border border-border rounded-xl px-2.5 py-2 text-xs text-ink mt-1 focus:outline-hidden"
                  >
                    <option value="">None</option>
                    <option value="sample-papers">Sample Papers</option>
                    <option value="resources">Resource Library</option>
                    <option value="planner">Path Planner</option>
                    <option value="revision-center">Revision Center</option>
                    <option value="mastery-dashboard">Mastery Dashboard</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">Button Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Open Question Bank"
                    value={newActionLabel}
                    onChange={e => setNewActionLabel(e.target.value)}
                    className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full py-3 bg-orange hover:bg-orange-dark text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-orange/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? 'Broadcasting...' : 'Broadcast to All Students'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
