'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createProductAction, syncVariantsAction } from '@/app/actions/product-actions';
import { getGlobalAttributesAction } from '@/app/actions/attribute-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { AttributeSelector } from '@/components/admin/catalog/products/attribute-selector';
import { VariantMatrix } from '@/components/admin/catalog/products/variant-matrix';
import { ProductGalleryManager } from '@/components/admin/media/product-gallery-manager';
import { ImagePreviewInput } from '@/components/ui/image-preview-input';
import { toast } from 'sonner';
import { createCategoryAction } from '@/app/actions/category-actions';
import { createBrandAction } from '@/app/actions/brand-actions';
import {
  ShoppingBag,
  Sparkles,
  Sliders,
  Box,
  Plus,
  X,
  Layers,
  FileText,
  DollarSign,
  Palette,
  CheckCircle2,
  Package,
  Wand2,
  Barcode,
} from 'lucide-react';
import { BarcodeSvg } from '@/components/admin/barcode-svg';
import { BarcodeScannerModal } from '@/components/admin/barcode-scanner-modal';

interface AddProductFormProps {
  categories: { id: string; name: string; parentId?: string | null }[];
  brands: { id: string; name: string }[];
  redirectOnSuccess?: string;
}

export function AddProductForm({ categories, brands, redirectOnSuccess }: AddProductFormProps) {
  const router = useRouter();
  const [productType, setProductType] = React.useState<'simple' | 'variant'>('simple');
  const [isPending, startTransition] = React.useTransition();
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = React.useState(false);

  // Local lists for categories & brands to allow direct additions
  const [categoriesList, setCategoriesList] = React.useState(categories);
  const [brandsList, setBrandsList] = React.useState(brands);

  const formattedCategoryOptions = React.useMemo(() => {
    const catMap = new Map<string, { id: string; name: string; parentId?: string | null }>();
    categoriesList.forEach((c) => catMap.set(c.id, c));

    return categoriesList.map((c) => {
      if (!c.parentId) {
        return { id: c.id, label: `📁 ${c.name} (Category)`, tier: 1 };
      }
      const parent = catMap.get(c.parentId);
      if (!parent || !parent.parentId) {
        const pName = parent ? parent.name : '';
        return { id: c.id, label: `  ↳ ${pName ? pName + ' > ' : ''}${c.name} (Subcategory)`, tier: 2 };
      }
      const grandParent = catMap.get(parent.parentId);
      const gpName = grandParent ? grandParent.name : '';
      return { id: c.id, label: `    ↳ ↳ ${gpName ? gpName + ' > ' : ''}${parent.name} > ${c.name} (Child)`, tier: 3 };
    });
  }, [categoriesList]);

  React.useEffect(() => {
    setCategoriesList(categories);
  }, [categories]);

  React.useEffect(() => {
    setBrandsList(brands);
  }, [brands]);

  // Direct Add Category State
  const [isAddingCategory, setIsAddingCategory] = React.useState(false);
  const [newCategoryName, setNewCategoryName] = React.useState('');
  const [newCategoryImageUrl, setNewCategoryImageUrl] = React.useState('');
  const [isCategoryPending, setIsCategoryPending] = React.useState(false);

  // Direct Add Brand State
  const [isAddingBrand, setIsAddingBrand] = React.useState(false);
  const [newBrandName, setNewBrandName] = React.useState('');
  const [isBrandPending, setIsBrandPending] = React.useState(false);

  // Basic product details
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [price, setPrice] = React.useState('');
  const [compareAtPrice, setCompareAtPrice] = React.useState('');
  const [costPrice, setCostPrice] = React.useState('');
  const [sku, setSku] = React.useState('');
  const [barcode, setBarcode] = React.useState('');
  const [stock, setStock] = React.useState('10');
  const [status, setStatus] = React.useState<'active' | 'draft' | 'archived'>('active');
  const [imageUrl, setImageUrl] = React.useState('');
  const [galleryUrls, setGalleryUrls] = React.useState<string[]>([]);
  const [categoryId, setCategoryId] = React.useState('');
  const [brandId, setBrandId] = React.useState('');
  const [weight, setWeight] = React.useState('');
  const [dimensions, setDimensions] = React.useState('');

  // Fashion Specification Attributes
  const [gender, setGender] = React.useState('unisex');
  const [material, setMaterial] = React.useState('');
  const [fit, setFit] = React.useState('');
  const [pattern, setPattern] = React.useState('');
  const [season, setSeason] = React.useState('');
  const [collection, setCollection] = React.useState('');
  const [occasion, setOccasion] = React.useState('');
  const [careInstructions, setCareInstructions] = React.useState('');
  const [countryOfOrigin, setCountryOfOrigin] = React.useState('India');

  // Global Attributes mapping
  const [globalAttributes, setGlobalAttributes] = React.useState<any[]>([]);
  const [selectedAttributeIds, setSelectedAttributeIds] = React.useState<string[]>([]);
  const [selectedValues, setSelectedValues] = React.useState<{ attributeId: string; valueIds: string[] }[]>([]);
  const [variantAttributeIds, setVariantAttributeIds] = React.useState<string[]>([]);
  const [variantsList, setVariantsList] = React.useState<any[]>([]);

  // Load global attributes
  React.useEffect(() => {
    startTransition(async () => {
      const res = await getGlobalAttributesAction();
      if (res.success && res.data) {
        setGlobalAttributes(res.data);
      }
    });
  }, []);

  // Auto-generate SKU helper
  const handleAutoGenerateSku = () => {
    if (!name.trim()) {
      toast.error('Enter a product name first to generate a SKU.');
      return;
    }
    const cleanPrefix = name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, '')
      .split(/\s+/)
      .map((w) => w.slice(0, 3))
      .join('-');
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    setSku(`${cleanPrefix || 'PRD'}-${randomSuffix}`);
    toast.success('SKU code generated!');
  };

  // Auto-generate Barcode helper (Standard 12-digit retail format)
  const handleAutoGenerateBarcode = () => {
    const randomDigits = Math.floor(100000000 + Math.random() * 900000000).toString();
    const generatedBarcode = `890${randomDigits}`;
    setBarcode(generatedBarcode);
    toast.success(`Barcode generated: ${generatedBarcode}`);
  };

  // Direct Add Category Handler
  const handleDirectAddCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newCategoryName.trim()) return;

    setIsCategoryPending(true);
    const formData = new FormData();
    formData.append('name', newCategoryName.trim());
    if (newCategoryImageUrl.trim()) {
      formData.append('imageUrl', newCategoryImageUrl.trim());
    }

    const res = await createCategoryAction(formData);
    setIsCategoryPending(false);

    if (res.success && res.data) {
      const created = res.data;
      setCategoriesList((prev) => [...prev, created]);
      setCategoryId(created.id);
      setNewCategoryName('');
      setNewCategoryImageUrl('');
      setIsAddingCategory(false);
      toast.success(`Category "${created.name}" created and selected!`);
    } else {
      toast.error(res.error || 'Failed to create category.');
    }
  };

  // Direct Add Brand Handler
  const handleDirectAddBrand = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newBrandName.trim()) return;

    setIsBrandPending(true);
    const formData = new FormData();
    formData.append('name', newBrandName.trim());

    const res = await createBrandAction(formData);
    setIsBrandPending(false);

    if (res.success && res.data) {
      const created = res.data;
      setBrandsList((prev) => [...prev, created]);
      setBrandId(created.id);
      setNewBrandName('');
      setIsAddingBrand(false);
      toast.success(`Brand "${created.name}" created and selected!`);
    } else {
      toast.error(res.error || 'Failed to create brand.');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim() || !price || !sku.trim()) {
      toast.error('Product name, selling price, and SKU are required.');
      return;
    }

    startTransition(async () => {
      // 1. Create Product (atomically sets up default variant & inventory if simple product)
      const res = await createProductAction({
        name,
        description: description || null,
        price,
        compareAtPrice: compareAtPrice || null,
        costPrice: costPrice || null,
        sku,
        barcode: barcode.trim() || null,
        stock: parseInt(stock, 10) || 0,
        categoryId: categoryId || null,
        brandId: brandId || null,
        imageUrl: imageUrl || null,
        galleryUrls: galleryUrls.filter(Boolean),
        productType,
        status,
        weight: weight || null,
        dimensions: dimensions || null,
        gender: gender || null,
        material: material || null,
        fit: fit || null,
        pattern: pattern || null,
        season: season || null,
        collection: collection || null,
        occasion: occasion || null,
        careInstructions: careInstructions || null,
        countryOfOrigin: countryOfOrigin || null,
      });

      if (!res.success || !res.productId) {
        toast.error(res.error || 'Failed to create product catalog item.');
        return;
      }

      const newProductId = res.productId;

      // 2. If variant product, sync variant options matrix
      if (productType === 'variant') {
        if (variantsList.length === 0) {
          toast.error('Please configure attributes and generate at least one variant.');
          return;
        }

        const syncRes = await syncVariantsAction(
          newProductId,
          selectedAttributeIds,
          selectedValues,
          variantsList
        );

        if (!syncRes.success) {
          toast.error(syncRes.error || 'Product created, but failed to sync variants matrix.');
          return;
        }
      } else if (selectedAttributeIds.length > 0) {
        // Tag attributes for simple product
        await syncVariantsAction(
          newProductId,
          selectedAttributeIds,
          selectedValues,
          []
        );
      }

      toast.success(`Product "${name}" successfully created and published!`);
      if (redirectOnSuccess) {
        router.push(redirectOnSuccess);
      } else {
        router.refresh();
      }
    });
  };

  const numPrice = parseFloat(price) || 0;
  const numCost = parseFloat(costPrice) || 0;
  const profitMargin = numPrice > 0 && numCost > 0 ? (((numPrice - numCost) / numPrice) * 100).toFixed(1) : null;
  const profitAmount = numPrice > 0 && numCost > 0 ? (numPrice - numCost).toFixed(2) : null;

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Primary Content (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Card 1: Basic Information */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-700" />
              <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                General Product Details
              </h3>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                  Product Name *
                </label>
                <Input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Heavyweight Boxy Graphic Tee"
                  required
                  disabled={isPending}
                  className="h-10 text-sm font-semibold bg-slate-50 border-slate-200 focus:bg-white focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                  Editorial Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Crafted with 280 GSM premium French terry cotton. Features dropped shoulders and ribbed crew collar..."
                  rows={4}
                  disabled={isPending}
                  className="w-full p-3 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 focus:bg-white resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Media & Gallery */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center gap-2">
              <Palette className="w-4 h-4 text-slate-700" />
              <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                Product Media &amp; Lookbook Gallery
              </h3>
            </CardHeader>
            <CardContent className="p-5">
              <ProductGalleryManager
                primaryImage={imageUrl}
                onPrimaryImageChange={(url) => setImageUrl(url)}
                galleryImages={galleryUrls}
                onGalleryImagesChange={(urls) => setGalleryUrls(urls)}
                folder="products"
                disabled={isPending}
              />
            </CardContent>
          </Card>

          {/* Card 3: Pricing & Unit Economics */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                  Pricing &amp; Margins (INR ₹)
                </h3>
              </div>
              {profitMargin && (
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  {profitMargin}% Gross Margin
                </span>
              )}
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                    Selling Price (₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400 select-none">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="1499.00"
                      required
                      disabled={isPending}
                      className="w-full pl-7 pr-3 py-2 text-xs font-bold font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white h-10"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                    Cost Price (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400 select-none">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      placeholder="650.00"
                      disabled={isPending}
                      className="w-full pl-7 pr-3 py-2 text-xs font-bold font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white h-10"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-tight">
                    MSRP / Compare Price (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400 select-none">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={compareAtPrice}
                      onChange={(e) => setCompareAtPrice(e.target.value)}
                      placeholder="2499.00"
                      disabled={isPending}
                      className="w-full pl-7 pr-3 py-2 text-xs font-bold font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white h-10"
                    />
                  </div>
                </div>
              </div>

              {profitAmount && (
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-center justify-between text-xs">
                  <div className="text-emerald-900 font-medium">
                    Estimated Net Profit per unit sold:{' '}
                    <strong className="font-mono font-bold text-emerald-950">₹{profitAmount}</strong>
                  </div>
                  <span className="font-extrabold text-[10px] uppercase text-emerald-700 bg-white px-2 py-0.5 rounded shadow-2xs border border-emerald-100">
                    Calculated
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 4: Product Specifications & Material Details */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-slate-700" />
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                    Style Specifications &amp; Material Details
                  </h3>
                  <p className="text-[11px] text-slate-500 font-normal">
                    Common properties shared across all units (displayed in PDP specifications accordion and storefront filters).
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                Product-Level Specs
              </span>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Gender / Department
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  >
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="unisex">Unisex</option>
                    <option value="kids">Kids</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Fit Silhouette
                  </label>
                  <input
                    type="text"
                    value={fit}
                    onChange={(e) => setFit(e.target.value)}
                    placeholder="e.g. Oversized / Slim Fit"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Material / Fabric
                  </label>
                  <input
                    type="text"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="e.g. 100% French Terry Cotton"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Pattern
                  </label>
                  <input
                    type="text"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder="e.g. Solid / Acid Wash"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Season
                  </label>
                  <input
                    type="text"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="e.g. Autumn/Winter 2026"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Collection / Capsule
                  </label>
                  <input
                    type="text"
                    value={collection}
                    onChange={(e) => setCollection(e.target.value)}
                    placeholder="e.g. Drop 01 / Old Money"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Occasion
                  </label>
                  <input
                    type="text"
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    placeholder="e.g. Streetwear / Casual"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Care Instructions
                  </label>
                  <input
                    type="text"
                    value={careInstructions}
                    onChange={(e) => setCareInstructions(e.target.value)}
                    placeholder="e.g. Machine wash cold, dry flat"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Country of Origin
                  </label>
                  <input
                    type="text"
                    value={countryOfOrigin}
                    onChange={(e) => setCountryOfOrigin(e.target.value)}
                    placeholder="e.g. India"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 5: Variant Matrix & Configured Attributes */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-700" />
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                    Purchasable Variant Options &amp; Inventory Matrix
                  </h3>
                  <p className="text-[11px] text-slate-500 font-normal">
                    Dimensions (e.g. Size, Color, Waist Size) that customers select to buy. Generates distinct warehouse SKUs, barcodes, and inventory counts.
                  </p>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                productType === 'variant'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                {productType === 'variant' ? 'Active Matrix' : 'Single SKU Mode'}
              </span>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
              {productType === 'simple' ? (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-slate-900 block">Single SKU Product Selected</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      This item sells as a standalone product using the master SKU and stock count defined above. If this product comes in different sizes, colors, or waist sizes, enable variants to generate separate barcodes &amp; stock per variation.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductType('variant')}
                    className="px-3.5 py-2 bg-slate-950 hover:bg-slate-800 text-white rounded text-xs font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer transition shrink-0 shadow-2xs"
                  >
                    Enable Variant Matrix
                  </button>
                </div>
              ) : (
                <>
                  <AttributeSelector
                    globalAttributes={globalAttributes}
                    selectedAttributeIds={selectedAttributeIds}
                    selectedValues={selectedValues}
                    variantAttributeIds={variantAttributeIds}
                    onChange={(ids, vals, vAttrIds) => {
                      setSelectedAttributeIds(ids);
                      setSelectedValues(vals);
                      if (vAttrIds) setVariantAttributeIds(vAttrIds);
                    }}
                    title="Select Variant Dimensions"
                    description="Select which dimensions (e.g. Waist Size, Size, Color) will generate purchasable variant SKUs in inventory."
                  />

                  <div className="pt-2">
                    <VariantMatrix
                      globalAttributes={globalAttributes}
                      selectedAttributeIds={selectedAttributeIds}
                      selectedValues={selectedValues}
                      variantAttributeIds={variantAttributeIds}
                      baseSku={sku}
                      basePrice={price}
                      onChange={(list) => setVariantsList(list)}
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Sidebar (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6 sticky top-20">
          {/* Card: Publishing & Actions */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                Status &amp; Publishing
              </h3>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {status}
              </span>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                  Product Type
                </label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as 'simple' | 'variant')}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                >
                  <option value="simple">Simple (Single Default SKU)</option>
                  <option value="variant">Variant (Matrix of Sizes/Colors)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                  Catalog Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                >
                  <option value="active">Active (Visible in Store)</option>
                  <option value="draft">Draft (Admin Only)</option>
                  <option value="archived">Archived (Unpublished)</option>
                </select>
              </div>

              <Button
                type="submit"
                disabled={isPending}
                className="w-full h-11 bg-slate-950 text-white hover:bg-slate-900 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                <ShoppingBag className="w-4 h-4" />
                {isPending ? 'Publishing Product...' : 'Create & Publish Product'}
              </Button>
            </CardContent>
          </Card>

          {/* Card: Inventory & SKU Identification */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                SKU &amp; Inventory
              </h3>
              <button
                type="button"
                onClick={handleAutoGenerateSku}
                className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                title="Generate SKU from product name"
              >
                <Wand2 className="w-3.5 h-3.5" /> Auto SKU
              </button>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                  Master SKU *
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="e.g. TEE-BOXY-BLK-01"
                  required
                  disabled={isPending}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 uppercase h-9"
                />
              </div>

              {productType === 'simple' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">
                    Opening Stock Units *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="10"
                    required
                    disabled={isPending}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>
              )}

              {/* Barcode (EAN / UPC / Custom Code) */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight flex items-center gap-1.5">
                    <Barcode className="w-3.5 h-3.5 text-slate-600" />
                    <span>Barcode / UPC / EAN</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsBarcodeScannerOpen(true)}
                      className="text-[11px] font-bold text-slate-800 hover:text-slate-950 flex items-center gap-1 cursor-pointer transition px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                      title="Scan packaging barcode with camera"
                    >
                      <Barcode className="w-3 h-3 text-indigo-600" /> Scan
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoGenerateBarcode}
                      className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer transition px-1.5 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100"
                      title="Generate standard retail barcode"
                    >
                      <Wand2 className="w-3 h-3" /> Auto
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="e.g. 8901234567890"
                  disabled={isPending}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 uppercase h-9"
                />
                {barcode.trim() && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded flex flex-col items-center justify-center gap-1">
                    <BarcodeSvg value={barcode.trim()} width={200} height={42} showText={true} />
                    <span className="text-[9px] text-slate-500 font-mono tracking-tight">
                      Standard Code 128 / EAN Barcode Preview
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="0.45"
                    className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase">Dimensions (cm)</label>
                  <input
                    type="text"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="30x20x4"
                    className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card: Taxonomy & Organization */}
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-tight text-slate-900 font-heading">
                Organization &amp; Taxonomy
              </h3>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {/* Category */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">Category</label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory(!isAddingCategory)}
                    className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    {isAddingCategory ? (
                      <>
                        <X className="w-3 h-3" /> Cancel
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" /> Quick Add
                      </>
                    )}
                  </button>
                </div>

                {isAddingCategory ? (
                  <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-lg space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Category name..."
                        className="h-8 px-2.5 text-xs bg-white border border-slate-300 rounded font-semibold w-full focus:outline-none focus:border-indigo-600"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleDirectAddCategory}
                        disabled={isCategoryPending || !newCategoryName.trim()}
                        className="h-8 px-3 text-xs bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700 cursor-pointer shrink-0"
                      >
                        {isCategoryPending ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setIsAddingCategory(true);
                      } else {
                        setCategoryId(e.target.value);
                      }
                    }}
                    disabled={isPending}
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  >
                    <option value="">Select Category / Subcategory...</option>
                    {formattedCategoryOptions.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                    <option value="__add_new__" className="font-bold text-indigo-600">
                      + Quick Add Category...
                    </option>
                  </select>
                )}
              </div>

              {/* Brand */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">Brand</label>
                  <button
                    type="button"
                    onClick={() => setIsAddingBrand(!isAddingBrand)}
                    className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    {isAddingBrand ? (
                      <>
                        <X className="w-3 h-3" /> Cancel
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" /> Quick Add
                      </>
                    )}
                  </button>
                </div>

                {isAddingBrand ? (
                  <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-lg space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newBrandName}
                        onChange={(e) => setNewBrandName(e.target.value)}
                        placeholder="Brand name..."
                        className="h-8 px-2.5 text-xs bg-white border border-slate-300 rounded font-semibold w-full focus:outline-none focus:border-indigo-600"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleDirectAddBrand}
                        disabled={isBrandPending || !newBrandName.trim()}
                        className="h-8 px-3 text-xs bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700 cursor-pointer shrink-0"
                      >
                        {isBrandPending ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={brandId}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setIsAddingBrand(true);
                      } else {
                        setBrandId(e.target.value);
                      }
                    }}
                    disabled={isPending}
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 h-9"
                  >
                    <option value="">Select Brand...</option>
                    {brandsList.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                    <option value="__add_new__" className="font-bold text-indigo-600">
                      + Quick Add Brand...
                    </option>
                  </select>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Floating Bottom Action Bar for Instant Reachability on All Devices */}
      <div className="sticky bottom-0 inset-x-0 z-30 p-3.5 sm:p-4 bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl rounded-lg flex items-center justify-between gap-3 mt-4">
        <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
          <span className="font-bold text-slate-900 truncate max-w-[180px] sm:max-w-xs">{name || 'New Catalog Item'}</span>
          {price && <span className="font-mono text-emerald-600 font-bold shrink-0">• ₹{price}</span>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="submit"
            disabled={isPending}
            className="h-10 px-5 bg-slate-950 text-white hover:bg-slate-900 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm cursor-pointer flex items-center gap-2"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span>{isPending ? 'Publishing...' : 'Create & Publish Product'}</span>
          </Button>
        </div>
      </div>

      {/* Integrated Barcode Scanner Modal */}
      <BarcodeScannerModal
        open={isBarcodeScannerOpen}
        onOpenChange={setIsBarcodeScannerOpen}
        onScan={(scanned) => {
          setBarcode(scanned);
          setIsBarcodeScannerOpen(false);
        }}
        title="Scan Product Barcode"
        description="Scan product packaging barcode or enter SKU."
      />
    </form>
  );
}
