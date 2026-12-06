import {invoiceHtml} from '../../shared/orderInvoice';
import type {Order} from '../types';
export function openOrderInvoice(order:Order){
 const html=invoiceHtml(order);
 if(!html)throw Error('Invoice unavailable: the quotation is not final or the stored order totals need review. Please contact support.');
 const win=window.open('','_blank');
 if(!win)throw Error('Allow pop-ups to view the order invoice.');
 win.opener=null;win.document.open();win.document.write(html);win.document.close();win.focus();
}
