import { useId } from 'react';
import type { Category, DesignElement, PrintArea, Side } from '../../../../shared/types';
import { DETAILS, SILHOUETTES, VIEWBOX, pointsToPath } from '../../../../shared/reference/silhouettes';
import { fontCss, luminance, shade } from '../../../utils/design';

interface GarmentViewProps {
  category: Category;
  colourHex: string;
  side?: Side;
  elements?: DesignElement[];
  printArea?: PrintArea;
  showPrintArea?: boolean;
  title: string;
  className?: string;
}

/** Vector product render shared by catalogue cards, thumbnails, the editor canvas and the try-on overlay. */
export function GarmentView({ category, colourHex, side = 'front', elements = [], printArea, showPrintArea, title, className }: GarmentViewProps) {
  const uidStr = useId().replace(/:/g, '');
  const path = pointsToPath(SILHOUETTES[category]);
  const dark = luminance(colourHex) < 0.35;
  const seam = dark ? shade(colourHex, 0.12) : shade(colourHex, -0.18);
  const mine = elements.filter((e) => e.side === side);
  const unit = printArea ? printArea.w / printArea.widthCm : 1;

  return (
    <svg viewBox={`-4 -4 ${VIEWBOX.w + 8} ${VIEWBOX.h + 8}`} role="img" aria-label={title} className={className}>
      <title>{title}</title>
      <defs>
        <linearGradient id={`sh${uidStr}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.1 : 0.35} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={dark ? 0.25 : 0.12} />
        </linearGradient>
        <clipPath id={`cl${uidStr}`}>
          <path d={path} />
        </clipPath>
      </defs>
      <g transform={side === 'back' ? `translate(${VIEWBOX.w} 0) scale(-1 1)` : undefined}>
        <path d={path} fill={colourHex} stroke={seam} strokeWidth={0.6} strokeLinejoin="round" />
        <path d={path} fill={`url(#sh${uidStr})`} />
        <path d={DETAILS[category][side]} fill="none" stroke={seam} strokeWidth={0.5} strokeLinecap="round" />
      </g>
      {printArea && (
        <g clipPath={`url(#cl${uidStr})`}>
        <g transform={`translate(${printArea.x} ${printArea.y})`}>
          {showPrintArea && (
            <rect
              x={0}
              y={0}
              width={printArea.w}
              height={printArea.h}
              fill="none"
              stroke={dark ? '#ffffff' : '#000000'}
              strokeOpacity={0.55}
              strokeWidth={0.35}
              strokeDasharray="1.4 1"
            />
          )}
          {mine.map((el) => (
            <g key={el.id} transform={`translate(${el.x * unit} ${el.y * unit}) rotate(${el.rotation})`}>
              {el.type === 'text' ? (
                <text
                  fill={el.color}
                  fontFamily={fontCss(el.font)}
                  fontWeight={600}
                  fontSize={(el.h / Math.max(1, (el.text ?? '').split('\n').length) / 1.2) * unit}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {(el.text ?? '').split('\n').map((line, i, arr) => (
                    <tspan key={i} x={0} dy={i === 0 ? `${-((arr.length - 1) * 1.2) / 2}em` : '1.2em'}>
                      {line || ' '}
                    </tspan>
                  ))}
                </text>
              ) : (
                <image href={el.src} x={(-el.w / 2) * unit} y={(-el.h / 2) * unit} width={el.w * unit} height={el.h * unit} preserveAspectRatio="none" />
              )}
            </g>
          ))}
        </g>
        </g>
      )}
    </svg>
  );
}
