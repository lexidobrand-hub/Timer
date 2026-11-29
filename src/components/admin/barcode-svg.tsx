'use client';

import * as React from 'react';

interface BarcodeSvgProps {
  value: string;
  width?: number | string;
  height?: number;
  className?: string;
  showText?: boolean;
}

/**
 * Standard Code 128 (subset B) SVG barcode generator.
 * Produces crisp, laser/optical-scannable 1D barcodes with zero external dependencies.
 */
export function BarcodeSvg({
  value,
  width = '100%',
  height = 50,
  className = '',
  showText = true,
}: BarcodeSvgProps) {
  // Code 128 patterns (107 patterns, 0-106)
  const CODE128_PATTERNS = [
    '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
    '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
    '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
    '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
    '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
    '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
  ];

  const START_B = 104;
  const STOP = 106;

  // Clean input string to ASCII 32-126
  const cleanValue = (value || '000000').slice(0, 32);

  // Calculate checksum
  let checksum = START_B;
  const patternIndices = [START_B];

  for (let i = 0; i < cleanValue.length; i++) {
    const charCode = cleanValue.charCodeAt(i) - 32;
    const valueIndex = Math.max(0, Math.min(charCode, 95));
    patternIndices.push(valueIndex);
    checksum += valueIndex * (i + 1);
  }

  patternIndices.push(checksum % 103);
  patternIndices.push(STOP);

  // Generate binary bars
  let binary = '';
  patternIndices.forEach((idx) => {
    const pat = CODE128_PATTERNS[idx] || CODE128_PATTERNS[0];
    for (let i = 0; i < pat.length; i++) {
      const width = parseInt(pat[i], 10);
      const isBar = i % 2 === 0;
      binary += (isBar ? '1' : '0').repeat(width);
    }
  });

  const barWidth = 2;
  const totalWidth = binary.length * barWidth;
  const svgHeight = height;

  return (
    <div className={`flex flex-col items-center inline-block ${className}`}>
      <svg
        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
        style={{ width, height: `${svgHeight}px`, maxWidth: '100%' }}
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block"
      >
        <rect width={totalWidth} height={svgHeight} fill="#ffffff" />
        {Array.from(binary).map((bit, idx) => {
          if (bit === '1') {
            return (
              <rect
                key={idx}
                x={idx * barWidth}
                y={0}
                width={barWidth}
                height={svgHeight}
                fill="#000000"
              />
            );
          }
          return null;
        })}
      </svg>
      {showText && (
        <span className="font-mono text-[10px] tracking-widest text-slate-900 mt-1 uppercase font-bold text-center block">
          {cleanValue}
        </span>
      )}
    </div>
  );
}
