'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { BarcodeSvg } from './barcode-svg';
import { Printer, FileText, Package, Truck, Check, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { formatPrice } from '@/core/pricing/format-price';
import { getStoreProfileAction } from '@/app/actions/store-profile-actions';
import { DEFAULT_STORE_PROFILE, type StoreProfile } from '@/core/config/store-profile';

export type PrintDocumentType = 'invoice' | 'packing-slip' | 'shipping-label';
export type PaperSize = 'a4' | 'letter' | 'a5' | 'thermal-4x6';
export type ZoomScale = 'fit' | '100%' | '75%';

interface OrderPrintDialogProps {
  order: any;
  isOpen: boolean;
  onClose: () => void;
  defaultType?: PrintDocumentType;
}

export function OrderPrintDialog({
  order,
  isOpen,
  onClose,
  defaultType = 'packing-slip',
}: OrderPrintDialogProps) {
  const [docType, setDocType] = React.useState<PrintDocumentType>(defaultType);
  const [paperSize, setPaperSize] = React.useState<PaperSize>('a4');
  const [zoomScale, setZoomScale] = React.useState<ZoomScale>('fit');
  const [storeProfile, setStoreProfile] = React.useState<StoreProfile>(DEFAULT_STORE_PROFILE);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await getStoreProfileAction();
        if (mounted && res.success && res.profile) {
          setStoreProfile(res.profile);
        }
      } catch (err) {
        console.warn('Could not load store profile for documents:', err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (isOpen) {
      setDocType(defaultType);
      if (defaultType === 'shipping-label') {
        setPaperSize('thermal-4x6');
      } else {
        setPaperSize('a4');
      }
    }
  }, [isOpen, defaultType]);

  // Adjust default paper size when switching docType
  const handleSelectDocType = (type: PrintDocumentType) => {
    setDocType(type);
    if (type === 'shipping-label') {
      setPaperSize('thermal-4x6');
    } else if (paperSize === 'thermal-4x6') {
      setPaperSize('a4');
    }
  };

  if (!order) return null;

  const orderNumber =
    order.orderNumber ||
    order.shippingAddress?.orderNumber ||
    `ORD-${order.id.slice(0, 8).toUpperCase()}`;

  const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const address = order.shippingAddress || {};
  const customerName =
    [address.firstName, address.lastName].filter(Boolean).join(' ') ||
    address.name ||
    'Customer';
  const email = address.email || 'customer@example.com';
  const phone = address.phone || 'N/A';
  const street1 = (address.addressLine1 || address.address1 || address.street || address.line1 || '').trim();
  const street2 = (address.addressLine2 || address.address2 || address.landmark || address.line2 || '').trim();
  const city = (address.city || '').trim();
  const state = (address.state || '').trim();
  const postalCode = (address.postalCode || address.pincode || address.zip || '').trim();
  const items = order.items || [];
  const tracking = address.tracking || {};
  const awbCode = tracking.awb || orderNumber;

  const subtotal = parseFloat(order.subtotal || order.totalAmount || '0');
  const total = parseFloat(order.totalAmount || '0');
  const tax = parseFloat(order.taxAmount || '0');
  const shipping = parseFloat(order.shippingAmount || '0');
  const discount = parseFloat(order.discountAmount || '0');

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  // Determine standard CSS @page size for printer
  const pageSizeRule =
    paperSize === 'thermal-4x6'
      ? '4in 6in'
      : paperSize === 'letter'
      ? 'letter portrait'
      : paperSize === 'a5'
      ? 'A5 portrait'
      : 'A4 portrait';

  const pageMarginRule =
    paperSize === 'thermal-4x6'
      ? '2mm'
      : paperSize === 'a5'
      ? '6mm 8mm'
      : '8mm 12mm';

  // Dynamic Print Stylesheet injected into DOM
  const printStyles = `
    @media print {
      body * {
        visibility: hidden !important;
      }
      #order-printable-document,
      #order-printable-document * {
        visibility: visible !important;
      }
      #order-printable-document {
        position: fixed !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        box-shadow: none !important;
        background: white !important;
        color: black !important;
        transform: none !important;
        overflow: visible !important;
      }
      @page {
        size: ${pageSizeRule};
        margin: ${pageMarginRule};
      }
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      tr {
        page-break-inside: avoid !important;
      }
    }
  `;

  // Scale transform for modal preview
  const getPreviewTransform = () => {
    if (zoomScale === '100%') {
      return { transform: 'none' };
    }
    if (zoomScale === '75%') {
      return { transform: 'scale(0.75)', transformOrigin: 'top center', marginBottom: '-120px' };
    }
    // 'fit' mode
    if (docType === 'shipping-label') {
      return { transform: 'scale(0.95)', transformOrigin: 'top center' };
    }
    return { transform: 'scale(0.82)', transformOrigin: 'top center', marginBottom: '-90px' };
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <style dangerouslySetInnerHTML={{ __html: printStyles }} />
      <DialogContent className="max-w-5xl w-[calc(100vw-1.5rem)] p-0 overflow-hidden bg-white text-slate-900 border border-slate-200 rounded-lg shadow-2xl max-h-[92dvh] flex flex-col">
        {/* Top Control Bar (Never Printed) */}
        <DialogHeader className="p-3.5 sm:p-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0 no-print pr-12">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded bg-slate-900 text-white">
              <Printer className="w-3.5 h-3.5" />
            </span>
            <div>
              <DialogTitle className="text-xs sm:text-sm font-black uppercase tracking-wider font-heading leading-tight">
                Order Logistics &amp; Document Printing
              </DialogTitle>
              <p className="text-[10px] text-slate-500 font-sans">
                Order: <span className="font-mono font-bold text-slate-700">{orderNumber}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Document Selector Pills */}
            <div className="flex items-center bg-white border border-slate-200 p-0.5 rounded shadow-2xs">
              <button
                type="button"
                onClick={() => handleSelectDocType('packing-slip')}
                className={`px-2.5 py-1 text-xs font-bold uppercase tracking-wider rounded transition cursor-pointer ${
                  docType === 'packing-slip'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Packing Slip
              </button>
              <button
                type="button"
                onClick={() => handleSelectDocType('invoice')}
                className={`px-2.5 py-1 text-xs font-bold uppercase tracking-wider rounded transition cursor-pointer ${
                  docType === 'invoice'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Tax Invoice
              </button>
              <button
                type="button"
                onClick={() => handleSelectDocType('shipping-label')}
                className={`px-2.5 py-1 text-xs font-bold uppercase tracking-wider rounded transition cursor-pointer ${
                  docType === 'shipping-label'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Shipping Label (4x6)
              </button>
            </div>

            {/* Paper Size Selector */}
            <div className="flex items-center bg-white border border-slate-200 rounded px-2 py-0.5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase mr-1.5">Paper:</span>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer h-7"
              >
                <option value="a4">A4 (210×297mm)</option>
                <option value="letter">Letter (8.5×11&quot;)</option>
                <option value="a5">A5 (148×210mm)</option>
                <option value="thermal-4x6">4×6&quot; Thermal</option>
              </select>
            </div>

            {/* Zoom / Scale Toggle */}
            <div className="flex items-center bg-white border border-slate-200 p-0.5 rounded text-[11px] shadow-2xs">
              <button
                type="button"
                onClick={() => setZoomScale('fit')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                  zoomScale === 'fit' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-950'
                }`}
                title="Fit full page on screen without cut-off"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => setZoomScale('100%')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                  zoomScale === '100%' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-950'
                }`}
                title="Actual 100% print scale"
              >
                100%
              </button>
            </div>

            {/* Print Trigger Button */}
            <Button
              onClick={handlePrint}
              size="sm"
              className="bg-slate-950 hover:bg-slate-850 text-white text-xs font-bold uppercase tracking-wider h-8 px-4 gap-1.5 cursor-pointer shadow-xs shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Document</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Printable Canvas Area (Simulated Desk Preview with Zoom Scaling) */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto bg-slate-200/75 flex justify-center print-container min-h-0">
          {/* ========================================================= */}
          {/* 1. WAREHOUSE PACKING SLIP & PICK LIST                     */}
          {/* ========================================================= */}
          {docType === 'packing-slip' && (
            <div
              id="order-printable-document"
              style={getPreviewTransform()}
              className="bg-white border border-slate-300 p-8 shadow-md w-full max-w-2xl font-sans text-slate-900 print-page transition-transform duration-200"
            >
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h1 className="text-xl font-black uppercase tracking-tight font-heading">
                    {storeProfile.storeName}
                  </h1>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
                    Fulfillment &amp; Warehouse Packing Slip
                  </span>
                  <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                    <p>Date: {orderDate}</p>
                    <p>Order ID: {order.id.slice(0, 8).toUpperCase()}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Hub: {storeProfile.warehouseAddress.facilityName} ({storeProfile.warehouseAddress.postalCode})
                    </p>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <BarcodeSvg value={orderNumber} width={180} height={45} showText={true} />
                </div>
              </div>

              {/* Destination & Carrier Details */}
              <div className="grid grid-cols-2 gap-6 my-5 text-xs border border-slate-200 p-4 bg-slate-50/70">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                    SHIP TO
                  </span>
                  <p className="font-bold text-sm text-slate-900">{customerName}</p>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {street1 && <>{street1}<br /></>}
                    {street2 && <>{street2}<br /></>}
                    {[city, state].filter(Boolean).join(', ')}{postalCode ? ` — ${postalCode}` : ''}
                    <br />
                    Phone: {phone}
                  </p>
                </div>

                <div className="border-l border-slate-200 pl-4">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                    PACKAGE DETAILS
                  </span>
                  <p className="font-bold text-slate-900">
                    Carrier: {tracking.courierName || 'Standard Express'}
                  </p>
                  <p className="text-slate-600 mt-0.5 font-mono">AWB: {awbCode}</p>
                  <p className="text-slate-600">Total Items: {items.length} units</p>
                  <p className="font-bold text-slate-900 mt-1 uppercase text-[11px]">
                    Payment: {order.status === 'confirmed' || order.status === 'paid' ? 'PREPAID' : 'COD'}
                  </p>
                </div>
              </div>

              {/* Pick & Pack Item Table with Checkboxes */}
              <div className="my-5">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-[10px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-2 w-8 text-center">Pack</th>
                      <th className="py-2">Product Description</th>
                      <th className="py-2 w-32">SKU</th>
                      <th className="py-2 w-28 text-center">Barcode</th>
                      <th className="py-2 text-right w-12">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.map((item: any, idx: number) => {
                      const sku = item.sku || 'N/A';
                      const skuDisplay = sku.length > 18 ? `${sku.slice(0, 8)}...${sku.slice(-6)}` : sku;
                      const barcode = item.variant?.barcode || item.barcode || sku;
                      const optionsStr = item.options
                        ? Object.entries(item.options)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(' · ')
                        : '';

                      return (
                        <tr key={idx} className="py-2.5">
                          <td className="py-2.5 text-center align-middle">
                            <div className="w-4 h-4 border-2 border-slate-400 rounded-none inline-block" />
                          </td>
                          <td className="py-2.5 pr-2">
                            <span className="font-bold text-slate-900 block leading-tight">{item.name}</span>
                            {optionsStr && (
                              <span className="text-[10px] text-slate-500 mt-0.5 block">{optionsStr}</span>
                            )}
                          </td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-700" title={sku}>
                            {skuDisplay}
                          </td>
                          <td className="py-2.5 text-center">
                            <BarcodeSvg value={barcode} width={100} height={26} showText={false} />
                            <span className="text-[8px] font-mono text-slate-500 block truncate max-w-[100px] mx-auto">
                              {barcode}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-black font-mono text-sm">
                            {item.quantity || 1}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer Sign-off */}
              <div className="mt-8 pt-4 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
                <div>
                  <p>Packed by: __________________________</p>
                  <p className="mt-1">Quality Checked by: __________________</p>
                </div>
                <div className="text-right">
                  <p>{storeProfile.storeName} LOGISTICS • ALL RIGHTS RESERVED</p>
                  <p className="mt-1">Inspection Timestamp: {new Date().toLocaleTimeString('en-IN')}</p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2. OFFICIAL TAX INVOICE                                   */}
          {/* ========================================================= */}
          {docType === 'invoice' && (
            <div
              id="order-printable-document"
              style={getPreviewTransform()}
              className="bg-white border border-slate-300 p-8 shadow-md w-full max-w-2xl font-sans text-slate-900 print-page transition-transform duration-200"
            >
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h1 className="text-2xl font-black uppercase tracking-tight font-heading">
                    {storeProfile.storeName}
                  </h1>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
                    Tax Invoice / Commercial Receipt
                  </span>
                  <p className="text-xs text-slate-600 mt-1 leading-tight">
                    {storeProfile.legalBusinessName}
                    <br />
                    GSTIN: {storeProfile.gstin}
                    <br />
                    {storeProfile.registeredAddress.line1}
                    {storeProfile.registeredAddress.line2 ? `, ${storeProfile.registeredAddress.line2}` : ''}
                    <br />
                    {storeProfile.registeredAddress.city}, {storeProfile.registeredAddress.state} — {storeProfile.registeredAddress.postalCode}
                  </p>
                </div>

                <div className="text-right flex flex-col items-end">
                  <BarcodeSvg value={orderNumber} width={180} height={45} showText={true} />
                  <p className="text-xs text-slate-500 mt-1 font-mono">Invoice Date: {orderDate}</p>
                </div>
              </div>

              {/* Buyer Information */}
              <div className="grid grid-cols-2 gap-6 my-5 text-xs border border-slate-200 p-4 bg-slate-50/70">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                    BILLED TO / SHIPPED TO
                  </span>
                  <p className="font-bold text-sm text-slate-900">{customerName}</p>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {street1 && <>{street1}<br /></>}
                    {street2 && <>{street2}<br /></>}
                    {[city, state].filter(Boolean).join(', ')}{postalCode ? ` — ${postalCode}` : ''}
                    <br />
                    Email: {email} | Phone: {phone}
                  </p>
                </div>

                <div className="border-l border-slate-200 pl-4 text-xs">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                    INVOICE SUMMARY
                  </span>
                  <p className="text-slate-600">Order Ref: <strong className="text-slate-900 font-mono">{orderNumber}</strong></p>
                  <p className="text-slate-600">
                    Mode: {order.status === 'confirmed' || order.status === 'paid' ? 'Prepaid (Online)' : 'COD'}
                  </p>
                  <p className="text-slate-600">
                    Place of Supply: {address.state || storeProfile.registeredAddress.state || 'Telangana'}
                  </p>
                </div>
              </div>

              {/* Items Table */}
              <div className="my-5">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-[10px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-2">Item Description</th>
                      <th className="py-2 w-32">SKU</th>
                      <th className="py-2 text-right w-24">Price</th>
                      <th className="py-2 text-center w-12">Qty</th>
                      <th className="py-2 text-right w-28">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.map((item: any, idx: number) => {
                      const sku = item.sku || 'N/A';
                      const skuDisplay = sku.length > 18 ? `${sku.slice(0, 8)}...${sku.slice(-6)}` : sku;
                      const price = parseFloat(item.price || '0');
                      const qty = item.quantity || 1;
                      const lineTotal = price * qty;

                      return (
                        <tr key={idx} className="py-2.5">
                          <td className="py-2.5 pr-2">
                            <span className="font-bold text-slate-900 block leading-tight">{item.name}</span>
                            {item.options && (
                              <span className="text-[10px] text-slate-500 mt-0.5 block">
                                {Object.entries(item.options).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-700" title={sku}>
                            {skuDisplay}
                          </td>
                          <td className="py-2.5 text-right font-mono">{formatPrice(price)}</td>
                          <td className="py-2.5 text-center font-mono font-bold">{qty}</td>
                          <td className="py-2.5 text-right font-mono font-bold">{formatPrice(lineTotal)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Financial Totals */}
              <div className="flex justify-end pt-3 border-t-2 border-slate-900">
                <div className="w-72 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono font-medium">{formatPrice(subtotal)}</span>
                  </div>
                  {shipping > 0 ? (
                    <div className="flex justify-between text-slate-600">
                      <span>Shipping Charge:</span>
                      <span className="font-mono font-medium">{formatPrice(shipping)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <span>Shipping:</span>
                      <span className="text-emerald-700 font-bold uppercase text-[10px]">Free</span>
                    </div>
                  )}
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount Applied:</span>
                      <span className="font-mono font-medium">-{formatPrice(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Includes GST (18%):</span>
                    <span className="font-mono">{formatPrice(tax > 0 ? tax : (subtotal * 0.18) / 1.18)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm text-slate-950 pt-2 border-t border-slate-300">
                    <span>Grand Total:</span>
                    <span className="font-mono text-base">{formatPrice(total)}</span>
                  </div>
                </div>
              </div>

              {/* Terms */}
              <div className="mt-6 pt-3 border-t border-slate-200 text-[10px] text-slate-500 leading-relaxed">
                <p>
                  <strong>Terms &amp; Conditions:</strong> Goods once sold are covered under our 15-day return policy.
                  Computer-generated legal tax invoice under the CGST &amp; SGST Rules.
                </p>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 3. 4x6" STANDARD THERMAL SHIPPING / DISPATCH LABEL        */}
          {/* ========================================================= */}
          {docType === 'shipping-label' && (
            <div
              id="order-printable-document"
              style={getPreviewTransform()}
              className="bg-white border-2 border-slate-900 p-6 shadow-md w-full max-w-sm font-sans text-slate-900 print-page text-xs transition-transform duration-200"
            >
              {/* Carrier & Routing Header */}
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                <div>
                  <h2 className="text-xl font-black font-heading tracking-tight">{storeProfile.storeName}</h2>
                  <span className="text-[10px] font-mono uppercase font-bold text-slate-600">
                    EXPRESS COURIER
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black font-mono px-2 py-0.5 bg-slate-900 text-white block">
                    {order.status === 'confirmed' || order.status === 'paid' ? 'PREPAID' : 'COD'}
                  </span>
                  <span className="text-[10px] font-mono font-bold block mt-0.5">
                    {postalCode}
                  </span>
                </div>
              </div>

              {/* Big Carrier AWB Barcode */}
              <div className="my-4 py-2 border-b border-slate-200 text-center flex flex-col items-center">
                <BarcodeSvg value={awbCode} width={260} height={55} showText={true} />
              </div>

              {/* Ship To Section */}
              <div className="my-3 pb-3 border-b-2 border-slate-900">
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                  DELIVER TO (RECIPIENT)
                </span>
                <p className="font-black text-sm uppercase">{customerName}</p>
                <p className="text-slate-800 text-xs mt-1 leading-snug">
                  {street1 && <>{street1}<br /></>}
                  {street2 && <>{street2}<br /></>}
                  {[city, state].filter(Boolean).join(', ')}
                  <br />
                  <strong className="text-sm font-mono tracking-widest">{postalCode}</strong>
                </p>
                <p className="font-bold text-xs mt-1 font-mono">Contact: {phone}</p>
              </div>

              {/* Return Address & Package Specs */}
              <div className="my-2 text-[10px] text-slate-600 flex justify-between">
                <div>
                  <span className="font-bold uppercase text-[9px] text-slate-500 block">RETURN / SENDER:</span>
                  <p className="font-bold text-slate-900">{storeProfile.warehouseAddress.facilityName}</p>
                  <p>{storeProfile.warehouseAddress.line1}{storeProfile.warehouseAddress.line2 ? `, ${storeProfile.warehouseAddress.line2}` : ''}</p>
                  <p>{storeProfile.warehouseAddress.city}, {storeProfile.warehouseAddress.state} {storeProfile.warehouseAddress.postalCode}</p>
                  {storeProfile.warehouseAddress.pickupContactPhone && (
                    <p className="font-mono">Contact: {storeProfile.warehouseAddress.pickupContactPhone}</p>
                  )}
                </div>
                <div className="text-right">
                  <p>Order: {orderNumber}</p>
                  <p>Pieces: {items.length} units</p>
                  <p>Weight: ~0.65 kg</p>
                </div>
              </div>

              {/* Mini Order Barcode */}
              <div className="pt-2 border-t border-slate-300 text-center flex justify-center">
                <BarcodeSvg value={orderNumber} width={180} height={35} showText={true} />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
export default OrderPrintDialog;
