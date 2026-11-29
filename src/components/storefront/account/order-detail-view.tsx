'use client';

import * as React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import { Stack } from '@/components/layout/stack';
import { Icon } from '@/components/ui/icon';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { OrderPresenter } from '@/core/order/order.presenter';
import {
  requestOrderReturnAction,
  getOrderReturnStatusAction,
} from '@/app/actions/return-actions';
import { RotateCcw, CheckCircle2, AlertCircle, X, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

export interface OrderDetailViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  order: any; // DB detailed order record
}

type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

const STATUS_TIMELINE: { status: OrderStatus; label: string; desc: string }[] = [
  { status: 'pending', label: 'Order Placed', desc: 'We have received your order request.' },
  { status: 'confirmed', label: 'Confirmed', desc: 'Your order is being reviewed and verified.' },
  { status: 'processing', label: 'Processing', desc: 'Items are being packaged at our facility.' },
  { status: 'shipped', label: 'Shipped', desc: 'Your package is on the way to your destination.' },
  { status: 'delivered', label: 'Delivered', desc: 'Package has been delivered successfully.' },
];

/**
 * Detailed order invoice status tracking view.
 */
export function OrderDetailView({ order }: OrderDetailViewProps) {
  const orderNumber = order.orderNumber || order.shippingAddress?.orderNumber || order.id.slice(0, 8).toUpperCase();
  const activeStatusIndex = STATUS_TIMELINE.findIndex((t) => t.status === order.status);
  const tracking = order.shippingAddress?.tracking;
  const [isCopied, setIsCopied] = React.useState(false);

  // Return & Exchange State
  const [returnStatus, setReturnStatus] = React.useState<{
    id: string;
    status: string;
    reason: string;
    refundAmount: string;
    qcResult?: string | null;
    createdAt: Date;
  } | null>(null);
  const [isReturnModalOpen, setIsReturnModalOpen] = React.useState(false);
  const [returnReason, setReturnReason] = React.useState('Defective / Damaged Item');
  const [returnNotes, setReturnNotes] = React.useState('');
  const [isSubmittingReturn, setIsSubmittingReturn] = React.useState(false);

  // Check existing return on mount
  React.useEffect(() => {
    let mounted = true;
    if (order?.id) {
      getOrderReturnStatusAction(order.id).then((res) => {
        if (mounted && res.success && res.returnRequest) {
          setReturnStatus(res.returnRequest);
        }
      });
    }
    return () => {
      mounted = false;
    };
  }, [order?.id]);

  const handleCopyAwb = (awbCode: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(awbCode);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const handleRequestReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnReason.trim()) {
      toast.error('Please select a return reason.');
      return;
    }

    setIsSubmittingReturn(true);
    try {
      const res = await requestOrderReturnAction({
        orderId: order.id,
        reason: returnReason,
        notes: returnNotes,
      });

      if (res.success) {
        toast.success('Return request registered successfully. Our QC concierge will review it.');
        setIsReturnModalOpen(false);
        setReturnStatus({
          id: res.returnId || 'new',
          status: 'requested',
          reason: returnReason,
          refundAmount: order.totalAmount || '0.00',
          createdAt: new Date(),
        });
      } else {
        toast.error(res.error || 'Failed to submit return request.');
      }
    } catch {
      toast.error('An unexpected error occurred while requesting return.');
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  return (
    <Stack gap="5" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Heading level={2} className="text-base font-bold tracking-tight font-heading">
            Order Detail
          </Heading>
          <Text className="text-xs text-muted-foreground mt-0.5 font-sans">
            Tracking updates for invoice {OrderPresenter.formatOrderNumber(orderNumber)}.
          </Text>
        </div>
        <div className="flex items-center gap-2 sm:self-start flex-wrap">
          {order.status !== 'cancelled' && !returnStatus && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsReturnModalOpen(true)}
              className="font-bold text-xs uppercase cursor-pointer shrink-0 border-primary/40 hover:bg-primary/5 text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Request Return
            </Button>
          )}
          <Button asChild variant="outline" size="sm" className="font-bold text-xs uppercase cursor-pointer shrink-0">
            <Link href={`/track-order?orderNumber=${encodeURIComponent(orderNumber)}`}>
              <Icon name="Search" className="h-4 w-4 mr-1.5" />
              Live Tracker
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="font-bold text-xs uppercase cursor-pointer shrink-0">
            <Link href="/account/orders">
              <Icon name="ArrowLeft" className="h-4 w-4 mr-1.5" />
              Back to Orders
            </Link>
          </Button>
        </div>
      </div>

      {/* Return Request Active Banner */}
      {returnStatus && (
        <div className="p-4 rounded-lg border border-indigo-200 bg-indigo-50/70 dark:bg-indigo-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-indigo-950 dark:text-indigo-200 uppercase tracking-wide flex items-center gap-2">
                <span>Return Request: {returnStatus.status.toUpperCase()}</span>
                <span className="font-mono text-[10px] px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900 rounded">
                  Ref: {returnStatus.id.slice(0, 8)}
                </span>
              </div>
              <p className="text-indigo-800/80 dark:text-indigo-300 text-[11px] mt-0.5">
                Reason: {returnStatus.reason} · Refund Amount: ₹{parseFloat(returnStatus.refundAmount || '0').toFixed(2)}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 font-extrabold uppercase text-[10px] tracking-wider self-start sm:self-auto border border-indigo-100">
            {returnStatus.status === 'requested' && 'Under QC Review'}
            {returnStatus.status === 'approved' && 'Pickup Scheduled'}
            {returnStatus.status === 'item_received' && 'Inspection Ongoing'}
            {returnStatus.status === 'qc_passed' && 'QC Approved'}
            {returnStatus.status === 'refunded' && 'Refund Processed'}
            {returnStatus.status === 'rejected' && 'Rejected'}
          </span>
        </div>
      )}

      {/* Return Request Modal Dialog */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-card text-card-foreground border border-border w-full max-w-lg rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-border flex items-center justify-between bg-muted/20">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-5 h-5 text-primary" />
                <h3 className="font-extrabold text-sm uppercase tracking-wide font-heading">
                  Request Return / Exchange
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReturnModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestReturn} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-foreground">
                  Order Invoice
                </label>
                <div className="p-2.5 bg-muted/30 rounded border border-border text-xs font-mono font-semibold">
                  Invoice #{OrderPresenter.formatOrderNumber(orderNumber)} (Total: {OrderPresenter.formatCurrency(parseFloat(order.totalAmount))})
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-foreground">
                  Reason for Return *
                </label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full bg-background border border-border rounded px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary h-10"
                  required
                >
                  <option value="Defective / Damaged Item">Defective / Damaged Item</option>
                  <option value="Wrong Size or Fit">Wrong Size or Fit</option>
                  <option value="Item Not as Described">Item Not as Described</option>
                  <option value="Quality Not as Expected">Quality Not as Expected</option>
                  <option value="Received Wrong Product">Received Wrong Product</option>
                  <option value="Changed Mind / Other">Changed Mind / Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-foreground">
                  Additional Inspection Notes (Optional)
                </label>
                <textarea
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  rows={3}
                  placeholder="Provide any details about packaging, condition, or preferred exchange size..."
                  className="w-full bg-background border border-border rounded p-3 text-xs focus:outline-none focus:border-primary resize-none font-sans"
                />
              </div>

              <div className="p-3 bg-muted/20 border border-border rounded text-[11px] text-muted-foreground flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Our concierge team will review your return within 24 hours. A complimentary doorstep courier pickup will be scheduled automatically upon approval.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsReturnModalOpen(false)}
                  disabled={isSubmittingReturn}
                  className="text-xs uppercase font-bold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingReturn}
                  className="text-xs uppercase font-bold cursor-pointer"
                >
                  {isSubmittingReturn ? 'Submitting...' : 'Confirm Return Request'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shiprocket Carrier & Tracking Snapshot */}
      {tracking?.awb && (
        <Card className="border-border bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-4 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon name="Truck" className="h-4 w-4 text-foreground" />
              <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
                Logistics & Carrier Dispatch
              </Heading>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold">
              {tracking.lastStatus || 'Shipped'}
            </span>
          </CardHeader>
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-foreground">
                  {tracking.courierName || 'Shiprocket Partner'}
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="font-mono text-xs font-bold text-muted-foreground">
                  AWB: {tracking.awb}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyAwb(tracking.awb)}
                  className="text-[11px] text-muted-foreground hover:text-foreground font-medium underline cursor-pointer ml-1"
                >
                  {isCopied ? 'Copied!' : 'Copy'}
                </button>
              </div>

              {tracking.latestScan?.activity && (
                <Text className="text-xs text-muted-foreground mt-0.5">
                  Latest: {tracking.latestScan.activity} {tracking.latestScan.location ? `(${tracking.latestScan.location})` : ''}
                </Text>
              )}

              {tracking.estimatedDelivery && (
                <Text className="text-xs text-foreground font-semibold mt-0.5">
                  Expected Delivery: {tracking.estimatedDelivery}
                </Text>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {tracking.trackingUrl && (
                <Button asChild size="sm" variant="default" className="w-full sm:w-auto text-xs font-bold uppercase tracking-wider cursor-pointer">
                  <a href={tracking.trackingUrl} target="_blank" rel="noopener noreferrer">
                    <Icon name="ExternalLink" className="h-3.5 w-3.5 mr-1.5" />
                    Carrier Map
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Progress Timeline card */}
      {order.status !== 'cancelled' && (
        <Card className="border-border bg-card shadow-xs">
          <CardHeader className="p-4 border-b border-border bg-muted/10">
            <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
              Tracking Status
            </Heading>
          </CardHeader>
          <CardContent className="p-5">
            <div className="flex flex-col md:flex-row gap-5 items-start justify-between">
              {STATUS_TIMELINE.map((step, idx) => {
                const isPassed = idx <= activeStatusIndex;
                const isCurrent = idx === activeStatusIndex;

                return (
                  <div key={step.status} className="flex flex-1 flex-row md:flex-col gap-3 items-start relative w-full last:after:hidden">
                    {/* Connecting line */}
                    {idx < STATUS_TIMELINE.length - 1 && (
                      <div className={`hidden md:block absolute left-5 top-4 w-full h-0.5 -z-10 ${
                        idx < activeStatusIndex ? 'bg-primary' : 'bg-muted'
                      }`} />
                    )}

                    <div className={`h-8 w-8 rounded-full border-2 flex items-center justify-center shrink-0 text-xs font-bold ${
                      isPassed
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}>
                      {isPassed && !isCurrent ? (
                        <Icon name="Check" className="h-4 w-4" />
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </div>

                    <div>
                      <Text className={`text-xs font-bold ${isPassed ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step.label}
                      </Text>
                      <Text className="text-[10px] text-muted-foreground mt-0.5 max-w-[140px] leading-tight hidden md:block">
                        {step.desc}
                      </Text>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cancelled Banner */}
      {order.status === 'cancelled' && (
        <Card className="border-destructive/20 bg-destructive/5 text-destructive p-4 flex gap-3 items-center">
          <Icon name="AlertTriangle" className="h-5 w-5 shrink-0" />
          <div>
            <Text className="text-xs font-bold">This order has been cancelled.</Text>
            <Text className="text-[10px] text-muted-foreground/80 mt-0.5">Please contact customer support for help.</Text>
          </div>
        </Card>
      )}

      {/* Invoice details grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start w-full">
        {/* Left column: Address & payment */}
        <Stack gap="5" className="h-full justify-between">
          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="p-4 border-b border-border bg-muted/10">
              <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
                Shipping Address
              </Heading>
            </CardHeader>
            <CardContent className="p-4">
              <Text className="text-xs font-bold text-foreground">
                {order.shippingAddress?.firstName} {order.shippingAddress?.lastName}
              </Text>
              <Text className="text-xs text-muted-foreground mt-1.5 whitespace-pre-line leading-relaxed">
                {order.shippingAddress?.addressLine1}
                {order.shippingAddress?.addressLine2 ? `\n${order.shippingAddress.addressLine2}` : ''}
                {`\n${order.shippingAddress?.city}, ${order.shippingAddress?.state} ${order.shippingAddress?.postalCode}`}
                {`\n${order.shippingAddress?.country}`}
              </Text>
              <Text className="text-xs text-muted-foreground mt-2 font-mono">
                {order.shippingAddress?.phone}
              </Text>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="p-4 border-b border-border bg-muted/10">
              <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
                Order Summary
              </Heading>
            </CardHeader>
            <CardContent className="p-4 flex flex-col gap-2.5">
              <div className="flex justify-between items-center text-xs font-semibold">
                <span className="text-muted-foreground">Placed On</span>
                <span className="text-foreground">{OrderPresenter.formatOrderDate(order.createdAt)}</span>
              </div>
              <div className="flex justify-between items-center text-xs font-semibold">
                <span className="text-muted-foreground">Shipping Provider</span>
                <span className="text-foreground">{order.shippingMethod?.name || 'Standard Carrier'}</span>
              </div>
              <div className="flex justify-between items-center text-xs font-semibold">
                <span className="text-muted-foreground">Status Updates</span>
                <span className="text-foreground uppercase text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {OrderPresenter.formatStatus(order.status)}
                </span>
              </div>
            </CardContent>
          </Card>
        </Stack>

        {/* Right column: Items & breakdown */}
        <Stack gap="5">
          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="p-4 border-b border-border bg-muted/10">
              <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
                Items Purchased
              </Heading>
            </CardHeader>
            <CardContent className="p-4 divide-y divide-border/60">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {order.items?.map((item: any) => (
                <div key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="h-10 w-8 bg-muted rounded border border-border shrink-0 flex items-center justify-center overflow-hidden">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                      <Icon name="Package" className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Text className="text-xs font-semibold text-foreground line-clamp-1">{item.name}</Text>
                    <Text className="text-[10px] text-muted-foreground">Qty: {item.quantity}</Text>
                  </div>
                  <Text className="text-xs font-bold text-foreground shrink-0">
                    {OrderPresenter.formatCurrency(parseFloat(item.price) * item.quantity)}
                  </Text>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="p-4 border-b border-border bg-muted/10">
              <Heading level={3} className="text-xs font-bold uppercase tracking-wider font-heading">
                Pricing
              </Heading>
            </CardHeader>
            <CardContent className="p-4">
              <Stack gap="2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{OrderPresenter.formatCurrency(parseFloat(order.subtotal))}</span>
                </div>
                {parseFloat(order.discountAmount) > 0 && (
                  <div className="flex justify-between text-xs font-semibold text-emerald-600">
                    <span>Discount</span>
                    <span>-{OrderPresenter.formatCurrency(parseFloat(order.discountAmount))}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Shipping</span>
                  <span>
                    {parseFloat(order.shippingAmount) === 0 ? 'Free' : OrderPresenter.formatCurrency(parseFloat(order.shippingAmount))}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{OrderPresenter.formatCurrency(parseFloat(order.taxAmount))}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm font-extrabold">
                  <span className="font-heading">Total Amount</span>
                  <span className="font-heading font-extrabold">{OrderPresenter.formatCurrency(parseFloat(order.totalAmount))}</span>
                </div>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </div>
    </Stack>
  );
}
export default OrderDetailView;
