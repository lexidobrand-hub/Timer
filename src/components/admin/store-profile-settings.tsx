'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/typography';
import {
  Building2,
  MapPin,
  Truck,
  FileText,
  Mail,
  Phone,
  CheckCircle2,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getStoreProfileAction,
  updateStoreProfileAction,
} from '@/app/actions/store-profile-actions';
import {
  type StoreProfile,
  DEFAULT_STORE_PROFILE,
} from '@/core/config/store-profile';

export function StoreProfileSettingsPanel() {
  const [profile, setProfile] = React.useState<StoreProfile>(DEFAULT_STORE_PROFILE);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await getStoreProfileAction();
        if (mounted && res.success && res.profile) {
          setProfile(res.profile);
        }
      } catch (err) {
        console.error('Failed to load store profile:', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await updateStoreProfileAction(profile);
      if (res.success) {
        toast.success('Store & warehouse address configuration saved successfully!');
      } else {
        toast.error(res.error || 'Failed to save store profile.');
      }
    } catch {
      toast.error('An unexpected error occurred while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 border border-slate-200 rounded-xl bg-white text-center text-xs text-slate-500">
        Loading store profile and addresses...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6 w-full">
      {/* Top Banner */}
      <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-slate-950 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold uppercase tracking-tight text-slate-950 font-heading">
              Store &amp; Warehouse Address Profile
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-sans">
              Manage registered business credentials, official GSTIN, legal invoicing details, and warehouse fulfillment coordinates.
            </p>
          </div>
        </div>

        <Button
          type="submit"
          disabled={isSaving}
          className="bg-slate-950 text-white hover:bg-slate-900 font-extrabold text-xs uppercase tracking-wider px-5 h-10 shrink-0 cursor-pointer shadow-xs gap-1.5"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving...' : 'Save Addresses'}</span>
        </Button>
      </div>

      {/* 1. Legal Entity & Tax Credentials */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            <Heading level={3} className="text-xs font-extrabold uppercase tracking-tight text-slate-900">
              Legal Business Entity &amp; Invoicing Details
            </Heading>
          </div>
          <span className="text-[10px] font-bold uppercase text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            Tax Documents
          </span>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Brand / Store Name *
              </label>
              <input
                type="text"
                required
                value={profile.storeName}
                onChange={(e) => setProfile({ ...profile, storeName: e.target.value })}
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="e.g. LEXIDO ATELIER"
              />
              <p className="text-[10px] text-slate-400">Header name on slips &amp; storefront.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Registered Company Legal Name *
              </label>
              <input
                type="text"
                required
                value={profile.legalBusinessName}
                onChange={(e) => setProfile({ ...profile, legalBusinessName: e.target.value })}
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="e.g. Lexido Retail Pvt. Ltd."
              />
              <p className="text-[10px] text-slate-400">Entity named on official tax invoices.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                GSTIN / Tax Identification *
              </label>
              <input
                type="text"
                required
                value={profile.gstin}
                onChange={(e) => setProfile({ ...profile, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10 tracking-wider"
                placeholder="36AABCL1234F1Z8"
              />
              <p className="text-[10px] text-slate-400">15-digit GST identification code.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Support / Business Email *
              </label>
              <input
                type="email"
                required
                value={profile.contactEmail}
                onChange={(e) => setProfile({ ...profile, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="support@lexido.in"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Support / Customer Care Phone *
              </label>
              <input
                type="text"
                required
                value={profile.contactPhone}
                onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })}
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10 font-mono"
                placeholder="+91 9346823607"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Registered Business Address */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-700" />
            <Heading level={3} className="text-xs font-extrabold uppercase tracking-tight text-slate-900">
              Registered Office Address (Billed From)
            </Heading>
          </div>
          <span className="text-[10px] font-bold uppercase text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            Legal Place of Supply
          </span>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <p className="text-xs text-slate-500">
            This registered address is printed under the Seller header on all official GST tax invoices and commercial receipts.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Street Address / Building / Tower *
              </label>
              <input
                type="text"
                required
                value={profile.registeredAddress.line1}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, line1: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Atelier Tower, Financial District"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Area / Landmark (Optional)
              </label>
              <input
                type="text"
                value={profile.registeredAddress.line2 || ''}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, line2: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Gachibowli"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                City *
              </label>
              <input
                type="text"
                required
                value={profile.registeredAddress.city}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, city: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Hyderabad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                State *
              </label>
              <input
                type="text"
                required
                value={profile.registeredAddress.state}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, state: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Telangana"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                PIN Code *
              </label>
              <input
                type="text"
                required
                value={profile.registeredAddress.postalCode}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, postalCode: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="500032"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Country *
              </label>
              <input
                type="text"
                required
                value={profile.registeredAddress.country}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    registeredAddress: { ...profile.registeredAddress, country: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="India"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Central Fulfillment Warehouse & Return Dispatch Address */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-slate-700" />
            <Heading level={3} className="text-xs font-extrabold uppercase tracking-tight text-slate-900">
              Warehouse Fulfillment &amp; Return Address
            </Heading>
          </div>
          <span className="text-[10px] font-bold uppercase text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
            Courier Pickup &amp; Packing Slip
          </span>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-lg text-xs text-indigo-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              This warehouse PIN code automatically synchronizes with your <strong>Shiprocket Pickup Location</strong> and is printed as the return destination on 4x6&quot; shipping labels.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Facility / Hub Name *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.facilityName}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, facilityName: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="LEXIDO Logistics Hub"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Warehouse Street / Plot / Industrial Area *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.line1}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, line1: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Plot 42, Logistics Park, Shamshabad"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Warehouse Landmark (Optional)
              </label>
              <input
                type="text"
                value={profile.warehouseAddress.line2 || ''}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, line2: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Near Cargo Terminal"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                City *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.city}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, city: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Hyderabad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                State *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.state}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, state: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="Telangana"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Warehouse Pickup Pincode *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.postalCode}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: { ...profile.warehouseAddress, postalCode: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="500060"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                Pickup Contact Phone *
              </label>
              <input
                type="text"
                required
                value={profile.warehouseAddress.pickupContactPhone || ''}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    warehouseAddress: {
                      ...profile.warehouseAddress,
                      pickupContactPhone: e.target.value,
                    },
                  })
                }
                className="w-full px-3.5 py-2 text-xs font-mono font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-950 focus:bg-white h-10"
                placeholder="+91 9346823607"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
