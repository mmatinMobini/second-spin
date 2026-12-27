import { useInView } from '../hooks/useMedia';
import { formatPrice } from '../lib/format';
import type { StallData } from '../three/Stall';
import { SellPreviewScene } from '../three/SellPreviewScene';
import { SceneErrorBoundary } from './SceneErrorBoundary';

interface SellPreviewProps {
  data: StallData;
  reducedMotion: boolean;
}

/** Live 3D stall preview for the sell form, with a 2D fallback when WebGL is unavailable. */
export function SellPreview({ data, reducedMotion }: SellPreviewProps) {
  const { ref, inView } = useInView<HTMLDivElement>('80px');

  const fallback = (
    <div className="sell-preview-fallback">
      <div className="sell-fallback-card">
        <div className="sell-fallback-photo" style={{ background: data.accent }}>
          {data.image ? <img src={data.image} alt="" /> : <span>Your photo here</span>}
        </div>
        <strong>{data.title}</strong>
        <span>{data.priceCents > 0 ? formatPrice(data.priceCents) : 'Set your price'}</span>
      </div>
      <p>3D isn&rsquo;t available on this device — your stall card will still look like this.</p>
    </div>
  );

  return (
    <div
      ref={ref}
      className="sell-preview-stage"
      role="img"
      aria-label={`Live preview of your stall: ${data.title}${
        data.priceCents > 0 ? `, ${formatPrice(data.priceCents)}` : ''
      }, ${data.conditionLabel.toLowerCase()} condition.`}
    >
      <SceneErrorBoundary fallback={fallback}>
        <div className="sell-preview-canvas">
          <SellPreviewScene data={data} reducedMotion={reducedMotion} active={inView} />
        </div>
      </SceneErrorBoundary>
    </div>
  );
}
