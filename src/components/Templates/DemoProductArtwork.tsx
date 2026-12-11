import React from 'react';
import { ShoppingBag, Sparkles, Camera, Footprints, Heart, Shirt } from 'lucide-react';

export const DEMO_VISION_SAMPLES = [
  { id: 'kurti', label: 'Kurti Photo', title: 'Festive Floral Kurti', price: '₹1,299', bg: '#7C3AED', fg: '#F5F3FF' },
  { id: 'sneaker', label: 'Sneaker Photo', title: 'CloudStreet Sneakers', price: '₹2,499', bg: '#0F172A', fg: '#F8FAFC' },
  { id: 'frame', label: 'Gift Frame', title: 'Heart Memory Frame', price: '₹799', bg: '#DB2777', fg: '#FDF2F8' },
] as const;

export function buildSampleProductPng(hint: string, title = 'Product Query', price = '₹1,299'): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const palette = hint === 'sneaker'
      ? { a: '#1E293B', b: '#4338CA', pill: '#38BDF8', emoji: '👟' }
      : hint === 'frame'
        ? { a: '#9D174D', b: '#7C3AED', pill: '#FBCFE8', emoji: '🖼️' }
        : hint === 'cosmetics'
          ? { a: '#D97706', b: '#BE185D', pill: '#FEF3C7', emoji: '✨' }
          : { a: '#6D28D9', b: '#EC4899', pill: '#EDE9FE', emoji: '👗' };

    const grad = ctx.createLinearGradient(0, 0, 480, 480);
    grad.addColorStop(0, palette.a);
    grad.addColorStop(1, palette.b);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 480);

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(240, 200, 125, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '120px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(palette.emoji, 240, 205);

    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(title.slice(0, 26), 240, 375);

    ctx.fillStyle = palette.pill;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(price, 240, 418);

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export const DemoProductVisual: React.FC<{
  hint?: string;
  imageUrl?: string;
  title?: string;
  className?: string;
}> = ({ hint = 'kurti', imageUrl, title = 'D2C Product', className = '' }) => {
  const [failed, setFailed] = React.useState(false);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={title}
        onError={() => setFailed(true)}
        className={'object-cover ' + className}
      />
    );
  }

  const theme = hint === 'sneaker'
    ? { bg: 'from-slate-800 via-indigo-900 to-violet-800', icon: <Footprints className="h-9 w-9 text-indigo-200" />, tag: 'Streetwear Drop' }
    : hint === 'frame'
      ? { bg: 'from-rose-600 via-pink-600 to-purple-700', icon: <Heart className="h-9 w-9 text-rose-100" />, tag: 'Custom Gift' }
      : hint === 'cosmetics'
        ? { bg: 'from-amber-500 via-rose-500 to-fuchsia-600', icon: <Sparkles className="h-9 w-9 text-amber-50" />, tag: 'Skincare Combo' }
        : hint === 'camera'
          ? { bg: 'from-indigo-600 via-purple-600 to-pink-600', icon: <Camera className="h-9 w-9 text-white" />, tag: 'Customer Photo' }
          : { bg: 'from-violet-600 via-purple-600 to-fuchsia-600', icon: <Shirt className="h-9 w-9 text-violet-100" />, tag: 'Festive Collection' };

  return (
    <div className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${theme.bg} text-white ${className}`}>
      <div className="mb-2 grid h-16 w-16 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
        {theme.icon}
      </div>
      <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white/95">
        <ShoppingBag className="h-3 w-3" /> {theme.tag}
      </span>
    </div>
  );
};
