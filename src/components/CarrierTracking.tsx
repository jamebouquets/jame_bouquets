import {orderStatusLabel} from '../../shared/accountOrderRules';
import type { Order } from '../types';

function trackingDate(value: string) {
  return new Date(value + 'T12:00:00Z').toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function CarrierTracking({ order }: { order: Order }) {
  if (order.orderType === 'Custom' && !order.courierShipment?.waybill) return null;
  const shipment = order.courierShipment;
  const courier = shipment?.provider === 'shadowfax' ? 'Shadowfax' : shipment?.provider === 'delhivery' ? 'Delhivery' : null;
  const history = shipment?.trackingHistory ?? [];
  const courierEta = shipment?.promisedDeliveryDate?.slice(0, 10);
  const eta = courierEta || order.shippingEstimate?.estimatedDeliveryDate;
  const complete = order.status === 'Delivered' || order.status === 'Cancelled';
  const orderStage = order.status === 'Pending' ? 'Preparing your order' :
    order.status === 'Ready for Ship' && shipment?.waybill ? 'Awaiting courier pickup or first scan' : order.status;
  const status = orderStatusLabel(order.status);

  return (
    <section className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-4" aria-label="Delivery tracking">
      <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Delivery tracking</h3>
      <p className="text-base font-semibold text-stone-900" aria-live="polite">{status}</p>
      {order.paymentProgress&&<p className="text-xs text-stone-600">Payment: {order.paymentProgress}</p>}{order.exchangeRequest&&<p className="text-xs font-medium text-rose-700">{order.exchangeRequest.status}</p>}{shipment?.trackingStatus&&!complete&&<p className="text-xs text-stone-600">Courier: {shipment.trackingStatus}</p>}{shipment?.waybill && <p className="text-xs text-stone-600">{courier ? `${courier} AWB` : 'Tracking number'}{' '}
        <span className="font-mono">{shipment.waybill}</span>
      </p>}
      {eta && !complete && <p className="text-xs text-stone-600">
        {courierEta ? 'Courier estimated delivery' : 'Estimated delivery'} {trackingDate(eta)}
      </p>}
      {history.length > 0 && <ol className="mt-3 space-y-2 border-l border-stone-300 pl-4">
        {[...history].reverse().map(event => (
          <li key={event.at + '-' + event.code} className="text-xs">
            <p className="font-medium text-stone-800">{event.label}</p>
            <time className="text-stone-500" dateTime={event.at}>
              {new Date(event.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </time>
          </li>
        ))}
      </ol>}
    </section>
  );
}
