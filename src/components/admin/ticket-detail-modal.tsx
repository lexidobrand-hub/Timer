'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  updateTicketStatusAction,
  updateTicketPriorityAction,
  assignTicketAction,
  replyToTicketAction,
  getTicketDetailsAction,
} from '@/app/actions/ticket-actions';
import {
  User,
  Mail,
  Phone,
  Package,
  Calendar,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  MessageSquare,
  Loader2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

export interface AdminTicketItem {
  id: string;
  subject: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in-progress' | 'closed';
  assignedTo: string | null;
  orderId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  orderNumber?: string | null;
  orderTotal?: string | null;
}

interface StaffItem {
  id: string;
  fullName: string | null;
  email?: string | null;
}

interface TicketMessage {
  id: string;
  message: string;
  createdAt: Date | string;
  senderId: string;
  senderName: string | null;
  senderRole: string | null;
  senderEmail: string | null;
}

interface TicketDetailModalProps {
  ticket: AdminTicketItem | null;
  isOpen: boolean;
  onClose: () => void;
  staffList: StaffItem[];
  onTicketUpdated?: (updated: Partial<AdminTicketItem>) => void;
}

export function TicketDetailModal({
  ticket,
  isOpen,
  onClose,
  staffList,
  onTicketUpdated,
}: TicketDetailModalProps) {
  const [messages, setMessages] = React.useState<TicketMessage[]>([]);
  const [replyText, setReplyText] = React.useState('');
  const [isLoadingDetails, setIsLoadingDetails] = React.useState(false);
  const [isSendingReply, setIsSendingReply] = React.useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState(false);
  const [currentStatus, setCurrentStatus] = React.useState<string>(ticket?.status || 'open');
  const [currentPriority, setCurrentPriority] = React.useState<string>(ticket?.priority || 'medium');
  const [currentAssignee, setCurrentAssignee] = React.useState<string>(ticket?.assignedTo || '');

  React.useEffect(() => {
    if (!isOpen || !ticket) return;

    setCurrentStatus(ticket.status);
    setCurrentPriority(ticket.priority);
    setCurrentAssignee(ticket.assignedTo || '');
    setReplyText('');
    setIsLoadingDetails(true);

    getTicketDetailsAction(ticket.id)
      .then((res) => {
        if (res.success && res.ticket) {
          setMessages(res.ticket.messages || []);
          if (res.ticket.status) setCurrentStatus(res.ticket.status);
          if (res.ticket.priority) setCurrentPriority(res.ticket.priority);
          if (res.ticket.assignedTo) setCurrentAssignee(res.ticket.assignedTo);
        }
      })
      .catch((err) => {
        console.error('Failed to load ticket details:', err);
      })
      .finally(() => {
        setIsLoadingDetails(false);
      });
  }, [isOpen, ticket]);

  if (!ticket) return null;

  const handleStatusChange = async (newStatus: 'open' | 'in-progress' | 'closed') => {
    setIsUpdatingStatus(true);
    const prev = currentStatus;
    setCurrentStatus(newStatus);
    try {
      const res = await updateTicketStatusAction(ticket.id, newStatus);
      if (res.success) {
        toast.success(`Ticket status changed to ${newStatus.toUpperCase()}`);
        onTicketUpdated?.({ status: newStatus });
      } else {
        toast.error(res.error || 'Failed to update status');
        setCurrentStatus(prev);
      }
    } catch {
      setCurrentStatus(prev);
      toast.error('Could not update status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handlePriorityChange = async (newPriority: 'low' | 'medium' | 'high' | 'urgent') => {
    const prev = currentPriority;
    setCurrentPriority(newPriority);
    try {
      const res = await updateTicketPriorityAction(ticket.id, newPriority);
      if (res.success) {
        toast.success(`Priority updated to ${newPriority.toUpperCase()}`);
        onTicketUpdated?.({ priority: newPriority });
      } else {
        toast.error(res.error || 'Failed to update priority');
        setCurrentPriority(prev);
      }
    } catch {
      setCurrentPriority(prev);
      toast.error('Could not update priority');
    }
  };

  const handleAssignChange = async (newAssigneeId: string) => {
    const prev = currentAssignee;
    setCurrentAssignee(newAssigneeId);
    try {
      const res = await assignTicketAction(ticket.id, newAssigneeId);
      if (res.success) {
        toast.success('Ticket assignment updated');
        onTicketUpdated?.({ assignedTo: newAssigneeId });
      } else {
        toast.error(res.error || 'Failed to assign ticket');
        setCurrentAssignee(prev);
      }
    } catch {
      setCurrentAssignee(prev);
      toast.error('Could not assign ticket');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    setIsSendingReply(true);
    try {
      const res = await replyToTicketAction(ticket.id, replyText.trim());
      if (res.success) {
        toast.success('Response dispatched to customer.');
        // Append local message
        setMessages((prev) => [
          ...prev,
          {
            id: `temp-${Date.now()}`,
            message: replyText.trim(),
            createdAt: new Date(),
            senderId: 'admin',
            senderName: 'Atelier Support Concierge',
            senderRole: 'admin',
            senderEmail: 'support@lexido.in',
          },
        ]);
        setReplyText('');
        if (currentStatus === 'open') {
          setCurrentStatus('in-progress');
          onTicketUpdated?.({ status: 'in-progress' });
        }
      } else {
        toast.error(res.error || 'Failed to send reply.');
      }
    } catch {
      toast.error('Could not send reply.');
    } finally {
      setIsSendingReply(false);
    }
  };

  const formattedDate = ticket.createdAt
    ? new Date(ticket.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Recently';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[calc(100vw-1.5rem)] p-0 overflow-hidden bg-white text-slate-900 border border-slate-200 rounded-lg shadow-2xl max-h-[92dvh] flex flex-col">
        <DialogHeader className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80 flex flex-row items-center justify-between shrink-0 pr-12">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">
                TICKET #{ticket.id.slice(0, 8).toUpperCase()}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                {formattedDate}
              </span>
            </div>
            <DialogTitle className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight font-heading mt-1">
              {ticket.subject}
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 overflow-y-auto flex-1 min-h-0">
          {/* Main Left: Conversation & Reply Box (2 cols) */}
          <div className="md:col-span-2 flex flex-col border-b md:border-b-0 md:border-r border-slate-100 bg-white min-h-0">
            {/* Conversation Messages Thread */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4 max-h-[460px] bg-slate-50/30">
              {isLoadingDetails ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-xs font-mono">Loading ticket thread...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No additional message history found for this ticket.
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isAdmin = msg.senderRole === 'admin' || msg.senderRole === 'staff';
                  const time = new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'} gap-1`}
                    >
                      <div className="flex items-center gap-2 px-1 text-[11px] text-slate-500">
                        <span className="font-bold">
                          {isAdmin ? (
                            <span className="text-indigo-600 dark:text-indigo-400 font-black">
                              Concierge Support ({msg.senderName || 'Staff'})
                            </span>
                          ) : (
                            <span>{msg.senderName || ticket.customerName || 'Customer'}</span>
                          )}
                        </span>
                        <span>·</span>
                        <span className="text-[10px] text-slate-400 font-mono">{time}</span>
                      </div>

                      <div
                        className={`p-3.5 rounded-lg text-xs leading-relaxed max-w-[85%] whitespace-pre-wrap ${
                          isAdmin
                            ? 'bg-slate-900 text-white rounded-tr-none shadow-xs'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-xs'
                        }`}
                      >
                        {msg.message}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick Reply Form */}
            <form onSubmit={handleSendReply} className="p-4 border-t border-slate-100 bg-white space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                  Staff Response
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Dispatches email to customer</span>
              </div>
              <textarea
                rows={3}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type your response to the customer..."
                className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded focus:border-slate-950 focus:outline-none resize-none font-sans"
              />
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  {currentStatus !== 'closed' ? (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('closed')}
                      disabled={isUpdatingStatus}
                      className="text-xs text-rose-600 hover:text-rose-800 font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Close Ticket
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('open')}
                      disabled={isUpdatingStatus}
                      className="text-xs text-emerald-600 hover:text-emerald-800 font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Re-open Ticket
                    </button>
                  )}
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={isSendingReply || !replyText.trim()}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider h-9 px-4 gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSendingReply ? 'Sending...' : 'Send Response'}
                </Button>
              </div>
            </form>
          </div>

          {/* Right Sidebar: Customer, Order, Status & Assignment (1 col) */}
          <div className="p-5 bg-slate-50/60 space-y-5 overflow-y-auto max-h-[580px]">
            {/* Status & Priority Controls */}
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-3 shadow-2xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                TICKET MANAGEMENT
              </span>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                  Status
                </label>
                <select
                  value={currentStatus}
                  onChange={(e) => handleStatusChange(e.target.value as any)}
                  disabled={isUpdatingStatus}
                  className="w-full h-8 px-2.5 text-xs font-bold uppercase tracking-wider border border-slate-200 rounded bg-white text-slate-900 focus:outline-none focus:border-slate-950 cursor-pointer"
                >
                  <option value="open">OPEN</option>
                  <option value="in-progress">IN PROGRESS</option>
                  <option value="closed">CLOSED</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                  Priority
                </label>
                <select
                  value={currentPriority}
                  onChange={(e) => handlePriorityChange(e.target.value as any)}
                  className="w-full h-8 px-2.5 text-xs font-bold uppercase tracking-wider border border-slate-200 rounded bg-white text-slate-900 focus:outline-none focus:border-slate-950 cursor-pointer"
                >
                  <option value="low">LOW</option>
                  <option value="medium">MEDIUM</option>
                  <option value="high">HIGH</option>
                  <option value="urgent">URGENT</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                  Assignee
                </label>
                <select
                  value={currentAssignee}
                  onChange={(e) => handleAssignChange(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs font-medium border border-slate-200 rounded bg-white text-slate-900 focus:outline-none focus:border-slate-950 cursor-pointer"
                >
                  <option value="">Unassigned</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName || s.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Customer Details Card */}
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5 shadow-2xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                CUSTOMER DETAILS
              </span>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{ticket.customerName || 'Guest Customer'}</span>
                </div>
                {ticket.customerEmail && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <a
                      href={`mailto:${ticket.customerEmail}?subject=Re: ${encodeURIComponent(ticket.subject)}`}
                      className="hover:underline text-indigo-600 truncate"
                    >
                      {ticket.customerEmail}
                    </a>
                  </div>
                )}
                {ticket.customerPhone && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <a href={`tel:${ticket.customerPhone}`} className="hover:underline">
                      {ticket.customerPhone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Order Reference Card */}
            {ticket.orderNumber ? (
              <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5 shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  ORDER REFERENCE
                </span>
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between font-mono font-bold text-slate-900">
                    <span className="flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-slate-400" />
                      {ticket.orderNumber}
                    </span>
                    {ticket.orderTotal && <span>₹{ticket.orderTotal}</span>}
                  </div>
                  {ticket.orderId && (
                    <Link
                      href={`/admin/orders/${ticket.orderId}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 pt-1 uppercase tracking-wider"
                    >
                      Open Order Details <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
