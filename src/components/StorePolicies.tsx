import RichText from './RichText';
import { useCustomerTextStyle } from '../services/customerText';
import CustomerCopy from './CustomerCopy';
import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { SiteContent } from '../../shared/siteEditor';

export type PolicyType = 'delivery' | 'returns' | 'privacy' | 'terms';
const titles: Record<PolicyType, string> = {
  delivery: 'Delivery & ordering',
  returns: 'Cancellations & concerns',
  privacy: 'Privacy notice',
  terms: 'Terms & Conditions',
};

const termsSections: [string, string][] = [["1. Business identity and scope","Jame Bouquets is an individual-operated handmade gift business operated by Jame Parvin, Gorabazar, Berhampore, Murshidabad, West Bengal 742101, India. Website: jamebouquets.in. Official support: mail@jamebouquets.in. These terms apply to website use and orders. Nothing in these terms limits mandatory consumer rights."],["2. Eligibility and acceptance","Customers must be at least 18 and legally capable of contracting. Accept the terms and privacy policy at registration, acknowledge applicable order conditions at checkout and separately accept customisation conditions where relevant. Material updates may require renewed consent."],["3. Accounts and security","Provide accurate information, protect credentials and report unauthorised use. Registered email and phone cannot currently be edited through the portal; contact support for correction requests. Do not impersonate others or misuse accounts."],["4. Products and handmade variations","Minor variations in shape, size, arrangement, ribbon colour, wrapping, finish and dimensions may occur due to handcrafting, lighting and screen settings. Such variations alone do not qualify for refunds if the product substantially matches its description, selected colour, flower count and agreed specifications. Material discrepancies remain eligible for statutory remedies."],["5. Prices and charges","Prices are in INR. Applicable taxes, delivery, COD and any other compulsory charges must be disclosed before order confirmation. No additional charge or corrected price will be imposed without explicit agreement. Stock and availability are subject to verification."],["6. Order acceptance","Order Placed and Pending are requests, not acceptance. After verification, COD orders may be confirmed; prepaid orders require verified payment. Only Confirmed constitutes acceptance. Preparation follows confirmation, then Ready to Ship and Shipped. We may reject unavailable or suspicious orders for legitimate reasons and refund payments received."],["7. Payments","There is no online payment gateway. We contact customers to arrange UPI or bank transfer for prepaid orders. Payment is due within 24 hours of the request, otherwise the order may be cancelled. Customised orders require full prepayment and are not eligible for COD. Never share OTPs, UPI PINs or banking passwords. COD availability and charges are disclosed before confirmation."],["8. Cancellation","Customers may cancel standard orders before Ready to Ship, including during In Preparation, for a full refund of amounts paid. No voluntary change-of-mind cancellation is offered once Ready to Ship, subject to statutory rights. A proposed customised-order cancellation deduction of 50% of the actual discounted amount paid will not be enforced unless and until lawful reciprocal cancellation arrangements and applicable requirements are satisfied and disclosed; until then full refunds apply to eligible cancellations. If we cancel, we refund all amounts paid. Refunds for approved pre-dispatch cancellations are initiated within 48 hours."],["9. Customised orders","Preparation timelines are individually agreed. Customers must supply accurate names, dates, photographs and specifications and have permission to use submitted content. We provide progress, completion and packaging photographs or videos for review. Two minor modifications are free; further modifications or major changes outside the agreed requirements may be charged only with prior agreement. Our own errors are corrected free and do not count towards the limit. Approval does not waive rights for defects, damage or non-conformity."],["10. Shipping and delivery","Delivery is to serviceable Indian PIN codes where lawful. Standard preparation is estimated at 2–3 days and delivery at 6–10 days after dispatch. Custom preparation varies. Holidays, festivals and logistics may affect estimates. We investigate delays with Shadowfax and provide updates. After more than 16 days from Shipped, an undelivered order may be submitted for delayed cancellation; earlier statutory remedies remain available."],["11. Failed delivery and lost parcels","We request a reattempt after a failed delivery. After a second verified customer-related failure, the order may be cancelled with a full prepaid refund or no COD payment obligation. Courier failures are not customer rejection. Confirmed lost parcels receive a full prepaid refund or COD cancellation without charges."],["12. Refund claims and returns","No voluntary exchanges, replacements or change-of-mind returns are offered. For damaged, defective, incorrect or materially non-conforming goods, customers are encouraged to record a continuous unboxing video beginning before opening the sealed parcel and submit a claim with reasonable evidence within 48 hours of delivery. Alternative evidence and valid later claims will be considered. We aim to verify claims within 48 hours, explain rejection reasons and request reverse pickup within 48 hours of approval at our expense. Actual pickup and transit depend on the carrier. Genuine approved claims receive a full refund including compulsory charges for the affected purchase. Statutory remedies remain available."],["13. Refund processing","For approved returns, delayed cancellations and failed deliveries, we initiate refunds within 48 hours of verified return shipment or receipt of the returned parcel, depending on verification circumstances, without unreasonable delay. Lost parcels and pre-dispatch cancellations do not require return. Refunds are made by verified UPI or bank transfer; transaction reference, amount and date are communicated and recorded in the customer portal where supported. Bank credit times may vary. Contact support if pickup or refund is delayed."],["14. Fraud and product tampering","We may investigate packing records, parcel weight, photographs, videos, tracking and other reasonable evidence. Claims supported by evidence of deliberate damage, removed components, substitution, fabricated evidence or fraud may be rejected with reasons. No automatic rejection solely for absence of video."],["15. Care and safety","Keep ribbon products away from fire, heat, water, moisture and prolonged sunlight. Avoid crushing, pulling or improper cleaning and storage. Small parts and wires may present hazards; keep away from unsupervised children and pets. We are not responsible for customer-caused damage after delivery, without excluding pre-existing defects or legally required safety liability."],["16. Coupons and promotions","One coupon per order. Offers may be limited by product, size, PIN code, customer, expiry and usage count. Coupons are not cash and expired coupons cannot be redeemed. Misuse may lead to cancellation. Future offers may change without affecting accepted orders."],["17. Rewards and VIP membership","Only delivered, non-refunded orders qualify. Rewards are non-transferable and not redeemable for cash. Gifts are subject to availability with suitable alternatives where unavailable. Fraud may lead to disqualification. Future milestones and benefits may change; earned benefits are honoured under their applicable terms. Refunds may cause recalculation."],["18. Customer conduct and account suspension","Fraud, intentional repeated COD refusals, multiple-account abuse, abusive conduct, deliberately false information, unauthorised access and unlawful activity may result in proportionate suspension or termination. Legitimate refunds and statutory rights remain unaffected."],["19. Reviews and submitted content","Honest reviews are welcome; fake, abusive or unlawful content may be removed, but genuine negative reviews will not be removed merely for being negative. Customers must have permission to submit others’ photographs. Marketing use of photographs or testimonials requires separate permission."],["20. Intellectual property","Original brand assets, photographs, website content and designs are protected where applicable. Unauthorised commercial reproduction is prohibited. Customers retain rights in their own content and grant limited permission for order fulfilment. We may refuse unlawful or infringing requests. Purchasing a product does not transfer design rights."],["21. Privacy and communications","We use customer data for accounts, orders, delivery, refunds, support and security, sharing necessary data with essential providers. We do not sell customer information. Order-related contact and feedback may be sent by email, phone, SMS or WhatsApp as appropriate; promotions require subscription and an unsubscribe option. Customers may request correction or deletion. See our privacy notice for details."],["22. Account deletion","Customers may request deletion using verification and have a 30-day recovery period. Resolve pending orders and complaints before deletion where possible. After permanent deletion, account access and prior rewards are not restored by new registration. Limited identifiers may be retained where lawful and necessary to prevent reward abuse, with appropriate retention limits. Necessary transaction and dispute records remain retained as applicable; outstanding obligations survive deletion."],["23. Website availability and errors","We may temporarily suspend services for maintenance, security or upgrades. Obvious pricing, stock and discount errors may be corrected; affected orders may be cancelled where lawful with notice and full refund. No corrected price is charged without approval. Existing obligations remain."],["24. Third-party services and force majeure","Delivery and other service providers may be used; we remain responsible for applicable consumer obligations. Unavoidable events beyond reasonable control, including extreme weather, government restrictions, strikes and infrastructure failures, may excuse delay to the extent permitted by law. We communicate updates and honour applicable refunds."],["25. Liability and customer-caused losses","To the extent permitted by law, we exclude indirect or consequential losses such as missed celebrations or lost opportunities. This does not exclude statutory compensation, negligence liability or other non-excludable obligations. Customers are responsible for reasonable legally recoverable losses caused by deliberate fraud, infringement or unlawful misuse."],["26. Changes, severability and non-waiver","We may update terms with a revised date and notice of significant changes. Changes do not retrospectively disadvantage accepted orders. Invalid provisions are severed where possible; failure to enforce a provision once does not waive future enforcement."],["27. Grievance redressal and contact","Grievance Officer: Jame Parvin, owner. Email mail@jamebouquets.in. Address: Gorabazar, Berhampore, Murshidabad, West Bengal 742101, India. Complaints must be acknowledged within 48 hours, with a tracking reference; detailed responses are targeted within 3–5 working days and redressal within one month. We communicate investigation updates and reasons for rejection. Customers retain access to competent statutory authorities."]];

export default function StorePolicies({
  selected, onClose, onSelect, policyCopy,
}: {
  selected: PolicyType;
  onClose: () => void;
  onSelect: (policy: PolicyType) => void;
  policyCopy?: SiteContent['policyCopy'];
}) {
  const policyStyle = useCustomerTextStyle('policy.' + selected);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="policy-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-stone-950/65 p-3 sm:p-6">
      <div className="jb-customer-panel flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden bg-[#FCFAF7] text-stone-800 shadow-2xl">
        <div className="flex items-start justify-between border-b border-stone-200 px-6 py-5 sm:px-9">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-stone-500"><CustomerCopy id={"policies.0"} fallback={"Jame Bouquets · Customer information"}/></p>
            <h2 id="policy-title" className="mt-2 font-serif text-3xl font-normal">{titles[selected]}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close policies"
            className="rounded-sm p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900">
            <X className="h-5 w-5"/>
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto border-b border-stone-200 px-5 py-3 sm:px-9">
          {(Object.keys(titles) as PolicyType[]).map(key => (
            <button type="button" key={key} onClick={() => onSelect(key)}
              className={`shrink-0 px-3 py-2 text-xs transition-colors ${selected === key ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'}`}>
              {titles[key]}
            </button>
          ))}
        </div>
        <div className="overflow-y-auto px-6 py-7 text-sm leading-7 text-stone-700 sm:px-9">
          {selected !== 'terms' && policyCopy?.[selected]?.trim() ? <div className="whitespace-pre-wrap"><RichText value={policyCopy[selected]} presentation={policyStyle}/></div> : null}
          {!policyCopy?.[selected]?.trim() && selected === 'delivery' && (
            <div className="space-y-5">
              <p><strong>Where we deliver:</strong> We deliver across India to serviceable PIN codes. Enter your PIN code on the product page to check delivery availability and charges.</p>
              <p><strong>How an order works:</strong> Submit your selected products and contact details without paying online. Our team will contact you to confirm the arrangement, availability, preferred date, address, final amount and payment arrangements.</p>
              <p><strong>Timing:</strong> A preferred delivery date is a request, not a guaranteed delivery slot. Standard preparation is estimated at 2–3 days and delivery at 6–10 days after dispatch. Custom order preparation is individually agreed. Same-day delivery is not guaranteed.</p>
              <p>For questions about a pending order, use the order-tracking reference or email <a className="underline underline-offset-2" href="mailto:mail@jamebouquets.in">mail@jamebouquets.in</a>.</p>
            </div>
          )}
          {!policyCopy?.[selected]?.trim() && selected === 'returns' && (
            <div className="space-y-5">
              <p><strong>Cancellations:</strong> Sign in, open Track Your Order, and choose Cancel order if the button is available. Contact us with your order reference if you need help.</p>
              <p><strong>Damaged or incorrect items:</strong> For damaged, defective or incorrect products, email us with your order reference and reasonable evidence, preferably within 48 hours of delivery. Approved claims qualify for a full refund; see Terms & Conditions for the return process. Your statutory consumer rights still apply.</p>
              <p><strong>Made-to-order pieces:</strong> Ribbon colours, wrapping and handmade arrangements may be prepared specifically for you. Please confirm your preferences carefully when our team contacts you. Nothing here limits any rights you may have under applicable law.</p>
              <p>Reach us at <a className="underline underline-offset-2" href="mailto:mail@jamebouquets.in">mail@jamebouquets.in</a>.</p>
            </div>
          )}
          {!policyCopy?.[selected]?.trim() && selected === 'privacy' && (
            <div className="space-y-5">
              <p>We collect details you choose to provide when registering, placing an order or making an enquiry, such as your name, email, phone number, delivery address, product choices and order history.</p>
              <p>We use these details to verify accounts, process and follow up on orders, send confirmations, provide customer support and verify genuine product reviews. Public reviews show a shortened display name, not a customer's email address.</p>
              <p>We use service providers for website hosting, database storage, email delivery and product-image hosting. Session cookies support account sign-in and browser storage helps retain your shopping bag.</p>
              <p>To ask about information associated with your account, request a correction or raise a privacy concern, contact <a className="underline underline-offset-2" href="mailto:mail@jamebouquets.in">mail@jamebouquets.in</a>.</p>
            </div>
          )}
          {selected === 'terms' && (
            <div className="space-y-5"><p className="text-xs">Last updated: 5 December 2026</p>{termsSections.map(([heading, body]) => <section key={heading}><h3 className="font-semibold text-base mb-1">{heading}</h3><p>{body}</p></section>)}</div>
          )}
          <p className="mt-9 border-t border-stone-200 pt-4 text-xs text-stone-500"><CustomerCopy id={"policies.1"} fallback={"Jame Bouquets · Berhampore, Murshidabad, West Bengal"}/></p>
        </div>
      </div>
    </div>
  );
}
