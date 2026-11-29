'use client';

import * as React from 'react';
import { updateTicketStatusAction, assignTicketAction } from '@/app/actions/ticket-actions';
import { Button } from '@/components/ui/button';
import { DataTable, type ColumnDef, type FilterConfig } from './data-table';
import { TicketDetailModal, type AdminTicketItem } from './ticket-detail-modal';
import { toast } from 'sonner';
import { Eye } from 'lucide-react';

export type { AdminTicketItem };

interface StaffItem {
  id: string;
  fullName: string | null;
  email?: string | null;
}

interface TicketsListProps {
  initialTickets: AdminTicketItem[];
  staffList: StaffItem[];
}

export function TicketsList({ initialTickets, staffList }: TicketsListProps) {
  const [isPending, startTransition] = React.useTransition();
  const [ticketsList, setTicketsList] = React.useState<AdminTicketItem[]>(initialTickets);
  const [selectedTicket, setSelectedTicket] = React.useState<AdminTicketItem | null>(null);

  React.useEffect(() => {
    setTicketsList(initialTickets);
  }, [initialTickets]);

  const handleCloseTicket = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    startTransition(async () => {
      const res = await updateTicketStatusAction(id, 'closed');
      if (res.success) {
        toast.success('Ticket closed successfully');
        setTicketsList((prev) =>
          prev.map((t) => (t.id === id ? { ...t, status: 'closed' } : t))
        );
      } else {
        toast.error(res.error || 'Failed to close ticket');
      }
    });
  };

  const handleAutoAssign = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (staffList.length === 0) return;
    startTransition(async () => {
      const res = await assignTicketAction(id, staffList[0].id);
      if (res.success) {
        toast.success('Ticket assigned successfully');
        setTicketsList((prev) =>
          prev.map((t) => (t.id === id ? { ...t, assignedTo: staffList[0].id } : t))
        );
      } else {
        toast.error(res.error || 'Failed to assign ticket');
      }
    });
  };

  const handleTicketUpdated = (updated: Partial<AdminTicketItem>) => {
    if (!selectedTicket) return;
    setTicketsList((prev) =>
      prev.map((t) => (t.id === selectedTicket.id ? { ...t, ...updated } : t))
    );
    setSelectedTicket((prev) => (prev ? { ...prev, ...updated } : null));
  };

  const filterConfigs: FilterConfig[] = React.useMemo(
    () => [
      {
        id: 'status',
        label: 'Ticket Status',
        type: 'select',
        options: [
          { label: 'Open', value: 'open' },
          { label: 'In Progress', value: 'in-progress' },
          { label: 'Closed', value: 'closed' },
        ],
      },
      {
        id: 'priority',
        label: 'Priority',
        type: 'select',
        options: [
          { label: 'Urgent', value: 'urgent' },
          { label: 'High', value: 'high' },
          { label: 'Medium', value: 'medium' },
          { label: 'Low', value: 'low' },
        ],
      },
    ],
    []
  );

  const columns: ColumnDef<AdminTicketItem>[] = React.useMemo(
    () => [
      {
        header: 'Ticket Subject',
        sortable: true,
        sortValue: (row) => row.subject,
        cell: (row) => (
          <button
            type="button"
            onClick={() => setSelectedTicket(row)}
            className="flex flex-col gap-0.5 text-left group cursor-pointer"
          >
            <span className="font-semibold text-slate-900 text-xs group-hover:text-indigo-600 transition-colors">
              {row.subject}
            </span>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
              <span>ID: {row.id.slice(0, 8).toUpperCase()}</span>
              {row.customerName && (
                <>
                  <span>·</span>
                  <span className="text-slate-500 font-sans">{row.customerName}</span>
                </>
              )}
            </div>
          </button>
        ),
      },
      {
        header: 'Priority',
        sortable: true,
        sortValue: (row) => row.priority,
        cell: (row) => (
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              row.priority === 'urgent'
                ? 'bg-rose-50 text-rose-700 border border-rose-100'
                : row.priority === 'high'
                ? 'bg-amber-100 text-amber-800'
                : row.priority === 'medium'
                ? 'bg-slate-100 text-slate-700'
                : 'bg-slate-50 text-slate-400'
            }`}
          >
            {row.priority}
          </span>
        ),
      },
      {
        header: 'Status',
        sortable: true,
        sortValue: (row) => row.status,
        cell: (row) => (
          <span
            className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              row.status === 'open'
                ? 'bg-amber-100 text-amber-800'
                : row.status === 'in-progress'
                ? 'bg-slate-950 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {row.status}
          </span>
        ),
      },
      {
        header: 'Assigned To',
        sortable: true,
        sortValue: (row) =>
          staffList.find((s) => s.id === row.assignedTo)?.fullName || 'Unassigned',
        cell: (row) => {
          const assignee = staffList.find((s) => s.id === row.assignedTo);
          return (
            <span className="text-slate-700 text-xs font-medium">
              {assignee ? assignee.fullName : 'Unassigned'}
            </span>
          );
        },
      },
      {
        header: 'Actions',
        sortable: false,
        className: 'text-right',
        cell: (row) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              onClick={() => setSelectedTicket(row)}
              variant="outline"
              className="h-8 text-xs border-indigo-200 text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100 cursor-pointer rounded flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Details</span>
            </Button>
            {row.status !== 'closed' && (
              <Button
                onClick={(e) => handleCloseTicket(row.id, e)}
                disabled={isPending}
                variant="outline"
                className="h-8 text-xs border-slate-200 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer rounded"
              >
                Close
              </Button>
            )}
            <Button
              onClick={(e) => handleAutoAssign(row.id, e)}
              disabled={isPending}
              variant="outline"
              className="h-8 text-xs border-slate-200 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer rounded"
            >
              Auto Assign
            </Button>
          </div>
        ),
      },
    ],
    [staffList, isPending]
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={ticketsList}
        filterConfigs={filterConfigs}
        searchPlaceholder="Search tickets by subject, customer name, ID..."
        searchableKeys={(item) => [
          item.subject,
          item.id,
          item.customerName || '',
          item.customerEmail || '',
          item.orderNumber || '',
        ]}
        getItemKey={(item) => item.id}
        emptyStateMessage="No support tickets match your search filters."
      />

      {/* Ticket Details & Response Modal */}
      <TicketDetailModal
        ticket={selectedTicket}
        isOpen={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        staffList={staffList}
        onTicketUpdated={handleTicketUpdated}
      />
    </>
  );
}

export default TicketsList;
