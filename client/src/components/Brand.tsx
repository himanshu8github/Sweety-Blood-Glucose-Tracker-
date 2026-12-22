import { Droplet } from 'lucide-react';

export function Brand({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className={inverted ? 'brand brand-inverted' : 'brand'}>
      <span className="brand-mark" aria-hidden="true">
        <Droplet fill="currentColor" size={18} strokeWidth={2.2} />
      </span>
      <span className="brand-text">Sweety</span>
    </div>
  );
}
