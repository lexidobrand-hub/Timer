'use client';

import * as React from 'react';
import {
  updateOrderStatusAction,
  shipOrderWithShiprocketAction,
  searchOrderByBarcodeAction,
} from '@/app/actions/admin-actions';
import { DataTable, type ColumnDef, type FilterConfig } from '@/components/admin/data-table';
import { Truck, ExternalLink, Eye, Barcode, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { OrderDetailSheet } from '@/components/admin/order-detail-sheet';
import { BarcodeScannerModal } from '@/components/admin/barcode-scanner-modal';
import { OrderPrintDialog } from '@/components/admin/order-print-dialog';
import { calculateOrderProfit } from '@/core/order/order-profit';

interface OrderItem {
  id: string;
  orderNumber?: string | null;
  createdAt: Date;
  totalAmount: string;
  status: string;
  items: any[];
  payments?: any[];
  shippingAddress: any;
}

interface SuppliersItem {
  id: string;
  name: string;
  status: string;
}

interface SuppliersMappedItem {
  id: string;
  productId: string;
  supplierId: string;
}

interface OrdersListProps {
  initialOrders: OrderItem[];
  activeSuppliers: SuppliersItem[];
  mappedLinks: SuppliersMappedItem[];
}

export function OrdersList({
  initialOrders,
  activeSuppliers,
  mappedLinks,
}: OrdersListProps) {
  const [orders, setOrders] = React.useState(initialOrders);
  const [isPending, startTransition] = React.useTransition();
  const [shippingOrderId, setShippingOrderId] = React.useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = React.useState<any | null>(null);
  const [globalScannerOpen, setGlobalScannerOpen] = React.useState(false);
  const [printOrder, setPrintOrder] = React.useState<any | null>(null);
  const [printDialogOpen, setPrintDialogOpen] = React.useState(false);

  React.useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  const currentSelectedOrder = React.useMemo(() => {
    if (!selectedOrder) return null;
    return orders.find((o) => o.id === selectedOrder.id) || selectedOrder;
  }, [orders, selectedOrder]);

  const handleGlobalBarcodeScan = async (scannedCode: string) => {
    const clean = scannedCode.trim().toLowerCase();
    if (!clean) return;

    // 1. Fast local cache lookup (0 network roundtrips)
    const localMatched = tableData.find((o) => {
      const orderNum = (o.orderNumber || '').toLowerCase();
      const id = (o.id || '').toLowerCase();
      const awb = ((o.shippingAddress as any)?.tracking?.awb || '').toLowerCase();
      const email = (o.email || '').toLowerCase();
      const hasItem = (o.items || []).some((item: any) => {
        const sku = (item.sku || '').toLowerCase();
        const barcode = (item.variant?.barcode || '').toLowerCase();
        return sku === clean || barcode === clean;
      });

      return orderNum === clean || id === clean || awb === clean || email === clean || hasItem;
    });

    if (localMatched) {
      setSelectedOrder(localMatched);
      setGlobalScannerOpen(false);
      toast.success(`Found Order ${localMatched.orderNumber}`);
      return;
    }

    // 2. High-performance server lookup for unpaginated orders, AWBs, and item barcodes
    try {
      const res = await searchOrderByBarcodeAction(scannedCode);
      if (res.success && res.order) {
        const foundOrder = res.order;
        setSelectedOrder(foundOrder);
        setOrders((prev) => {
          if (!prev.some((o) => o.id === foundOrder.id)) {
            return [foundOrder, ...prev];
          }
          return prev;
        });
        setGlobalScannerOpen(false);
        toast.success(`Found Order ${foundOrder.orderNumber || foundOrder.id.slice(0, 8)}`);
      } else {
        toast.error(`No order found matching "${scannedCode}".`);
      }
    } catch {
      toast.error(`No order found matching "${scannedCode}".`);
    }
  };

  const handleShiprocketDispatch = (orderId: string) => {
    setShippingOrderId(orderId);
    startTransition(async () => {
      const res = await shipOrderWithShiprocketAction(orderId);
      setShippingOrderId(null);
      if (res.success) {
        toast.success(`Dispatched via ${res.courierName}! AWB: ${res.awbCode}`);
        setOrders((prev) =>
          prev.map((o) => {
            if (o.id === orderId) {
              const currentAddr = o.shippingAddress || {};
              return {
                ...o,
                status: 'shipped',
                shippingAddress: {
                  ...currentAddr,
                  tracking: {
                    shippingProvider: 'shiprocket',
                    awb: res.awbCode,
                    courierName: res.courierName,
                    trackingUrl: res.trackingUrl,
                  },
                },
              };
            }
            return o;
          })
        );
      } else {
        toast.error(res.error || 'Failed to dispatch via Shiprocket.');
      }
    });
  };

  const handleStatusChange = (orderId: string, currentStatus: string, newStatus: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );

    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, newStatus as any);
      if (res.success) {
        toast.success(`Order status updated to ${newStatus.toUpperCase()}.`);
      } else {
        toast.error(res.error || 'Failed to update order status.');
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: currentStatus } : o))
        );
      }
    });
  };

  const getSubOrderId = (orderId: string, routeKey: string) => {
    let hash = 0;
    const str = orderId + routeKey;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return `SO-${Math.abs(hash).toString(16).slice(0, 8).toUpperCase()}`;
  };

  const [orderTab, setOrderTab] = React.useState<'active' | 'failed' | 'all'>('active');

  // Pre-build O(1) lookup maps to avoid repeated linear scans per order item
  const supplierMap = React.useMemo(() => {
    const map = new Map<string, SuppliersItem>();
    activeSuppliers.forEach((s) => map.set(s.id, s));
    return map;
  }, [activeSuppliers]);

  const productSupplierMap = React.useMemo(() => {
    const map = new Map<string, SuppliersItem>();
    mappedLinks.forEach((link) => {
      const sup = supplierMap.get(link.supplierId);
      if (sup) map.set(link.productId, sup);
    });
    return map;
  }, [mappedLinks, supplierMap]);

  // Transform data + compute all summary metrics in a single O(N) pass
  const { enrichedOrders, activeOrders, failedOrders, metrics } = React.useMemo(() => {
    let activeCount = 0;
    let failedCount = 0;
    let pendingCount = 0;
    let dispatchedCount = 0;
    let totalProfitSum = 0;

    const allEnriched = orders.map((order) => {
      const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
        month: 'numeric',
        day: 'numeric',
        year: 'numeric',
      });

      const orderNumber =
        order.orderNumber ||
        order.shippingAddress?.orderNumber ||
        `LX${new Date(order.createdAt).getTime().toString().slice(-10)}`;

      const email = order.shippingAddress?.email || 'customer@example.com';
      const city = order.shippingAddress?.city || 'Mumbai';

      // Routing split groups using O(1) Map lookup
      const groups: Record<
        string,
        { items: any[]; supplierName: string; isPartner: boolean }
      > = {};

      (order.items || []).forEach((item) => {
        const boutique = productSupplierMap.get(item.productId) || null;
        const key = boutique ? `partner-${boutique.id}` : 'lexido';
        if (!groups[key]) {
          groups[key] = {
            items: [],
            supplierName: boutique ? boutique.name : 'LEXIDO Originals',
            isPartner: !!boutique,
          };
        }
        groups[key].items.push(item);
      });

      const subOrdersList = Object.entries(groups).map(([, value]) => {
        const itemsCount = value.items.reduce((sum, item) => sum + item.quantity, 0);
        const subtotal = value.items.reduce(
          (sum, item) => sum + parseFloat(item.price) * item.quantity,
          0
        );

        return {
          subOrderId: getSubOrderId(order.id, value.supplierName),
          routeTo: value.supplierName,
          isPartner: value.isPartner,
          itemsCount,
          subtotal,
        };
      });

      const isSplit = subOrdersList.length > 1;
      const profitData = calculateOrderProfit(order);

      if (profitData.isPaymentFailedOrAbandoned) {
        failedCount++;
      } else {
        activeCount++;
        if (order.status === 'pending') pendingCount++;
        if (order.status === 'shipped' || order.status === 'delivered') dispatchedCount++;
        if (profitData.isRealized) {
          totalProfitSum += profitData.orderProfit;
        }
      }

      return {
        ...order,
        orderNumber,
        email,
        city,
        orderDate,
        subOrdersList,
        isSplit,
        totalAmountVal: profitData.totalRevenue,
        orderCost: profitData.orderCost,
        orderProfit: profitData.orderProfit,
        profitMargin: profitData.profitMargin,
        isRealizedProfit: profitData.isRealized,
        isPaymentFailed: profitData.isPaymentFailedOrAbandoned,
      };
    });

    return {
      enrichedOrders: allEnriched,
      activeOrders: allEnriched.filter((o) => !o.isPaymentFailed),
      failedOrders: allEnriched.filter((o) => o.isPaymentFailed),
      metrics: {
        ordersCount: activeCount,
        failedCount,
        pendingCount,
        dispatchedCount,
        totalProfitSum,
      },
    };
  }, [orders, productSupplierMap]);

  const tableData = React.useMemo(() => {
    if (orderTab === 'failed') return failedOrders;
    if (orderTab === 'all') return enrichedOrders;
    return activeOrders;
  }, [orderTab, activeOrders, failedOrders, enrichedOrders]);

  // Filter Configuration
  const filterConfigs: FilterConfig[] = React.useMemo(
    () => [
      {
        id: 'status',
        label: 'Order Status',
        type: 'select',
        options: [
          { label: 'Pending', value: 'pending' },
          { label: 'Confirmed', value: 'processing' },
          { label: 'Shipped', value: 'shipped' },
          { label: 'Delivered', value: 'delivered' },
          { label: 'Cancelled', value: 'cancelled' },
          { label: 'Refunded', value: 'refunded' },
        ],
      },
    ],
    []
  );

  // Column Definitions
  const columns: ColumnDef<typeof tableData[0]>[] = React.useMemo(
    () => [
      {
        header: 'Order Number & Customer',
        sortable: true,
        sortValue: (r) => r.orderNumber,
        cell: (row) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedOrder(row)}
                className="font-extrabold text-slate-900 hover:text-blue-600 hover:underline tracking-wide text-xs font-mono uppercase text-left cursor-pointer flex items-center gap-1 group"
                title="View full order details"
              >
                <span>{row.orderNumber}</span>
                <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-blue-600 opacity-60 group-hover:opacity-100 transition-opacity" />
              </button>
              {row.isSplit && (
                <span className="bg-slate-950 text-white text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm select-none">
                  SPLIT - {row.subOrdersList.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <span>{row.email}</span>
              <span>·</span>
              <span>{row.city}</span>
              <span>·</span>
              <span className="font-mono text-[11px] text-slate-400">{row.orderDate}</span>
            </div>
          </div>
        ),
      },
      {
        header: 'Routing Split',
        sortable: false,
        cell: (row) => (
          <div className="flex flex-col gap-1.5 min-w-[200px]">
            {row.subOrdersList.map((sub) => (
              <div
                key={sub.subOrderId}
                className="bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200/80 flex items-center justify-between text-xs"
              >
                <div className="flex flex-col">
                  <span className="font-bold text-slate-800 text-[11px] font-mono">{sub.subOrderId}</span>
                  <span className="text-[10px] text-slate-500">{sub.routeTo}</span>
                </div>
                {sub.isPartner ? (
                  <span className="border border-slate-900 bg-white text-slate-950 text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded">
                    Partner
                  </span>
                ) : (
                  <span className="bg-slate-950 text-white text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded">
                    Lexido
                  </span>
                )}
              </div>
            ))}
          </div>
        ),
      },
      {
        header: 'Status',
        sortable: true,
        sortValue: (r) => r.status,
        cell: (row) => (
          <select
            value={row.status}
            disabled={isPending}
            onChange={(e) => handleStatusChange(row.id, row.status, e.target.value)}
            suppressHydrationWarning
            className="px-2.5 py-1 bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-slate-950 disabled:opacity-50 font-extrabold uppercase cursor-pointer text-[10px] tracking-wider h-8 transition"
          >
            <option value="pending">PENDING</option>
            <option value="processing">CONFIRMED</option>
            <option value="shipped">SHIPPED</option>
            <option value="delivered">DELIVERED</option>
            <option value="cancelled">CANCELLED</option>
            <option value="refunded">REFUNDED</option>
          </select>
        ),
      },
      {
        header: 'Shiprocket Logistics',
        sortable: false,
        cell: (row) => {
          const tracking = (row.shippingAddress as any)?.tracking;
          const isShippingThis = shippingOrderId === row.id;

          if (tracking?.awb) {
            return (
              <div className="flex flex-col gap-1 items-start text-xs">
                <span className="font-extrabold text-slate-900 text-[11px] font-mono flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-700" />
                  {tracking.courierName || 'Carrier'}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  AWB: {tracking.awb}
                </span>
                {tracking.trackingUrl && (
                  <a
                    href={tracking.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    <span>Track Consignment</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            );
          }

          return (
            <button
              onClick={() => handleShiprocketDispatch(row.id)}
              disabled={isPending || isShippingThis || row.status === 'cancelled' || row.status === 'refunded'}
              className="px-2.5 py-1 bg-slate-900 text-white rounded text-[10px] font-bold uppercase tracking-wider hover:bg-slate-800 disabled:opacity-40 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Truck className="w-3 h-3" />
              <span>{isShippingThis ? 'Generating AWB...' : 'Ship with Shiprocket'}</span>
            </button>
          );
        },
      },
      {
        header: 'Revenue & Profit',
        sortable: true,
        sortValue: (r) => r.totalAmountVal,
        className: 'text-right font-extrabold text-slate-900 text-xs',
        cell: (row) => (
          <div className="flex flex-col items-end">
            <span className="font-black text-slate-950 font-mono text-xs">
              {row.totalAmountVal.toLocaleString('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0,
              })}
            </span>
            {row.isRealizedProfit ? (
              <span
                className={`text-[10px] font-bold ${
                  row.orderProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {row.orderProfit >= 0 ? '+' : ''}
                {row.orderProfit.toLocaleString('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 0,
                })}{' '}
                ({row.profitMargin.toFixed(0)}%)
              </span>
            ) : (
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {row.isPaymentFailed ? 'Payment Failed' : row.status}
              </span>
            )}
          </div>
        ),
      },
      {
        header: 'Actions',
        sortable: false,
        className: 'text-right',
        cell: (row) => (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPrintOrder(row);
                setPrintDialogOpen(true);
              }}
              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded text-[10px] font-bold uppercase tracking-wider transition inline-flex items-center gap-1 cursor-pointer"
              title="Print Packing Slip, Tax Invoice, or Shipping Label"
            >
              <Printer className="w-3 h-3 text-slate-600" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedOrder(row)}
              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-[10px] font-bold uppercase tracking-wider transition inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              title="View order details"
            >
              <Eye className="w-3 h-3 text-white" />
              <span>Details</span>
            </button>
          </div>
        ),
      },
    ],
    [isPending]
  );

  return (
    <div className="flex flex-col gap-6 text-slate-900 font-sans w-full">
      {/* Metric summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 select-none">
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded flex flex-col justify-between h-20">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Orders</span>
          <span className="text-2xl font-bold text-slate-900 tracking-tight font-heading">{metrics.ordersCount}</span>
        </div>
        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded flex flex-col justify-between h-20">
          <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Realized Profit</span>
          <span className="text-2xl font-black text-emerald-700 tracking-tight font-heading">
            {metrics.totalProfitSum.toLocaleString('en-IN', {
              style: 'currency',
              currency: 'INR',
              maximumFractionDigits: 0,
            })}
          </span>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded flex flex-col justify-between h-20">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending Processing</span>
          <span className="text-2xl font-bold text-slate-900 tracking-tight font-heading">{metrics.pendingCount}</span>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded flex flex-col justify-between h-20">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dispatched Consignments</span>
          <span className="text-2xl font-bold text-slate-900 tracking-tight font-heading">{metrics.dispatchedCount}</span>
        </div>
      </div>

      {/* View Filter Tabs + Barcode Scanner Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setOrderTab('active')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              orderTab === 'active'
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Active Orders ({metrics.ordersCount})
          </button>
          <button
            type="button"
            onClick={() => setOrderTab('failed')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
              orderTab === 'failed'
                ? 'bg-white text-rose-700 shadow-2xs'
                : 'text-slate-600 hover:text-rose-700'
            }`}
          >
            <span>Failed / Abandoned</span>
            {metrics.failedCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-100 text-rose-700 font-black">
                {metrics.failedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setOrderTab('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              orderTab === 'all'
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            All ({enrichedOrders.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setGlobalScannerOpen(true)}
          className="px-3.5 py-2 bg-slate-950 hover:bg-slate-800 text-white rounded text-xs font-bold uppercase tracking-wider transition inline-flex items-center gap-2 cursor-pointer shadow-xs w-fit"
        >
          <Barcode className="w-4 h-4 text-emerald-400" />
          <span>Scan Order / AWB Barcode</span>
        </button>
      </div>

      {/* Standardized DataTable Engine */}
      <DataTable
        columns={columns}
        data={tableData}
        filterConfigs={filterConfigs}
        searchPlaceholder="Search orders by number, email, or city..."
        searchableKeys={(item) => [item.orderNumber, item.email, item.city]}
        getItemKey={(item) => item.id}
        onRowClick={(item) => setSelectedOrder(item)}
        bulkActions={(keys, selectedItems, clearSelection) => (
          <select
            onChange={(e) => {
              if (!e.target.value) return;
              const newStatus = e.target.value;
              startTransition(async () => {
                let count = 0;
                for (const id of keys) {
                  const res = await updateOrderStatusAction(id, newStatus as any);
                  if (res.success) count++;
                }
                setOrders((prev) =>
                  prev.map((o) => (keys.includes(o.id) ? { ...o, status: newStatus } : o))
                );
                clearSelection();
                toast.success(`Updated ${count} orders to ${newStatus.toUpperCase()}`);
              });
            }}
            defaultValue=""
            disabled={isPending}
            className="bg-slate-800 border border-slate-700 text-white text-xs font-semibold h-8 px-3 rounded cursor-pointer"
          >
            <option value="" disabled>
              Bulk Update Status...
            </option>
            <option value="processing">Mark Confirmed</option>
            <option value="shipped">Mark Shipped</option>
            <option value="delivered">Mark Delivered</option>
            <option value="cancelled">Mark Cancelled</option>
          </select>
        )}
      />

      {/* Slide-Over Drawer for Detailed Order View */}
      <OrderDetailSheet
        order={currentSelectedOrder}
        open={!!selectedOrder}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null);
        }}
        activeSuppliers={activeSuppliers}
        mappedLinks={mappedLinks}
        onStatusChange={handleStatusChange}
        onShiprocketDispatch={handleShiprocketDispatch}
        isShipping={shippingOrderId === selectedOrder?.id}
        isPending={isPending}
      />

      {/* Global Order / AWB Barcode Scanner Modal */}
      <BarcodeScannerModal
        open={globalScannerOpen}
        onOpenChange={setGlobalScannerOpen}
        onScan={handleGlobalBarcodeScan}
        title="Order & Consignment Scanner"
        description="Scan an Order barcode (ORD-... or LX...), Shiprocket AWB, or product SKU to instantly open the order."
        placeholder="Scan or type Order # / AWB / SKU..."
      />

      {/* Quick Print Dialog from Orders Table */}
      {printOrder && (
        <OrderPrintDialog
          order={printOrder}
          isOpen={printDialogOpen}
          onClose={() => {
            setPrintDialogOpen(false);
            setPrintOrder(null);
          }}
          defaultType="packing-slip"
        />
      )}
    </div>
  );
}
export default OrdersList;
