import React from 'react';
import { BrandAlphabetLoader } from '@/components/common/brand-alphabet-loader';

export default function Loading() {
  return (
    <div className="fixed inset-0 w-screen h-screen flex items-center justify-center bg-white z-[99999]">
      <BrandAlphabetLoader fullScreen={true} loop={true} />
    </div>
  );
}
