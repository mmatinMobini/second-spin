import { useRef } from 'react';
import { ArrowRight, Check, Info, X } from 'lucide-react';
import type { Order } from '../../shared/types';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import { formatDate, formatPrice } from '../lib/format';
import { Portal } from './Portal';

interface OrderSuccessModalProps {
  order: Order | null;
  onClose: () => void;
  onViewPurchases: () => void;
}

function shortOrderId(id: string): string {
  return id.replace(/^ord_/, '').slice(0, 8).toUpperCase();
}

export function OrderSuccessModal({ order, onClose, onViewPurchases }: OrderSuccessModalProps) {
  if (!order) return null;
  return <OrderSuccessDialog order={order} onClose={onClose} onViewPurchases={onViewPurchases} />;
}

function OrderSuccessDialog({
  order,
  onClose,
  onViewPurchases,
}: {
  order: Order;
  onClose: () => void;
  onViewPurchases: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useLockBodyScroll(true);
  useFocusTrap(panelRef, true);
  useEscapeKey(onClose, true, true);

  const itemCount = order.items.length;

  return (
    <Portal>
      <div className="overlay-layer modal-layer success-layer">
        <div className="scrim scrim-strong" onClick={onClose} aria-hidden="true" />
        <div
          ref={panelRef}
          className="modal success-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="success-title"
          tabIndex={-1}
        >
          <button type="button" className="icon-button modal-close" onClick={onClose} aria-label="Close order confirmation">
            <X size={20} aria-hidden="true" />
          </button>

          <div className="success-burst" aria-hidden="true">
            <span className="success-badge">
              <Check size={34} strokeWidth={2.6} />
            </span>
            <i className="spark spark-1" />
            <i className="spark spark-2" />
            <i className="spark spark-3" />
            <i className="spark spark-4" />
          </div>

          <div className="success-head">
            <span className="eyebrow">Order claimed</span>
            <h2 id="success-title" className="success-title">
              Off to their second spin.
            </h2>
            <p className="success-sub">
              {itemCount === 1 ? 'Your find is' : `${itemCount} finds are`} marked as sold and saved to your purchases.
              The sellers will be delighted.
            </p>
          </div>

          <div className="order-receipt">
            <div className="order-receipt-head">
              <span>
                Order <strong>#{shortOrderId(order.id)}</strong>
              </span>
              <span>{formatDate(order.createdAt)}</span>
            </div>
            <ul className="order-receipt-items">
              {order.items.map((item) => (
                <li key={item.listingId} className="order-receipt-item">
                  <span className="order-receipt-thumb">
                    {item.image ? <img src={item.image} alt="" /> : null}
                  </span>
                  <span className="order-receipt-title">{item.title}</span>
                  <span className="order-receipt-price">{formatPrice(item.priceCents)}</span>
                </li>
              ))}
            </ul>
            <div className="order-receipt-total">
              <span>Total</span>
              <strong>{formatPrice(order.totalCents)}</strong>
            </div>
          </div>

          <p className="success-demo-note">
            <Info size={15} aria-hidden="true" />
            This was a demo checkout — no payment was taken and nothing will be shipped.
          </p>

          <div className="success-actions">
            <button type="button" className="btn btn-primary btn-block" onClick={onClose} data-autofocus>
              Keep exploring
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline btn-block" onClick={onViewPurchases}>
              View my purchases
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
