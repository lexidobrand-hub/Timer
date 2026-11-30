'use client';

import * as React from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Sparkles } from 'lucide-react';
import { cn } from '@/core/utils/cn';

interface AdminFormSheetProps {
  trigger?: React.ReactNode;
  title: string;
  description: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
  triggerAsChild?: boolean;
}

export function AdminFormSheet({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
  className,
  triggerAsChild = true,
}: AdminFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger && (
        <SheetTrigger asChild={triggerAsChild}>
          {trigger}
        </SheetTrigger>
      )}
      <SheetContent
        className={cn(
          "w-full max-w-[100vw] sm:max-w-[560px] border-r border-slate-200 bg-white p-0 flex flex-col h-[100dvh]",
          className
        )}
      >
        {/* Sticky Header Layout */}
        <div className="p-4 sm:p-6 border-b border-slate-100 flex-shrink-0 bg-white">
          <SheetHeader className="mb-0 pr-8">
            <SheetTitle className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500 shrink-0" /> {title}
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-500 font-sans">
              {description}
            </SheetDescription>
          </SheetHeader>
        </div>

        {/* Scrollable Content Container with bottom clearance for touch devices */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-28 sm:pb-8">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
