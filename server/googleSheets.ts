import crypto from 'node:crypto';
type Cell=string|number|boolean;
type Tab={name:string;rows:Cell[][];chart?:{title:string;series:number[]}};
const number=(v:any):number=>typeof v==='number'&&Number.isFinite(v)?v:0;
const money=(v:any):Cell=>typeof v==='number'&&Number.isFinite(v)?v:'';
const str=(v:any)=>typeof v==='string'?v:'';
const month=(v:any)=>{const t=Date.parse(str(v));return Number.isFinite(t)?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).format(new Date(t)).replace('/','-'):'';};
const email=(v:any)=>str(v).trim().toLowerCase();
function unique(rows:any[],key:(r:any)=>string){const map=new Map<string,any>();for(const row of rows){const id=key(row);if(id&&!map.has(id))map.set(id,row);}return [...map.values()];}
const standard=(o:any)=>o.orderType!=='Custom';
const paid=(o:any)=>standard(o)&&o.payment?.paymentStatus==='Verified';
const valid=(o:any)=>standard(o)&&o.status!=='Cancelled';
export function buildSheetTabs(kind:'users'|'orders',customers:any[],orders:any[]):Tab[]{
 const os=unique(orders,o=>str(o.id)||str(o.orderNumber)||String(o._id||''));
 const cs=unique(customers,c=>email(c.email)||str(c.id));
 const now=new Date().toISOString();
 if(kind==='users'){
  const rows:Cell[][]=[['Customer ID','Account ID','Name','Email','Phone','Address','Saved addresses','Joined','Updated','Verified','Ban until','Marketing consent','Total orders','Delivered','Cancelled','Open','Confirmed paid value','Average non-cancelled order value','Last order','Repeat buyer','Never ordered']];
  const months=new Map<string,number[]>();let never=0,buyers=0,repeat=0;
  for(const c of cs){
   const linked=os.filter(o=>c.customerId&&o.customerId===c.customerId||email(c.email)&&email(o.customerEmail||o.customer?.email)===email(c.email));
   const completed=linked.filter(o=>o.status==='Delivered'),cancelled=linked.filter(o=>o.status==='Cancelled'),purchases=linked.filter(valid),total=purchases.reduce((s,o)=>s+number(o.totalAmount),0);
   const noOrder=!linked.length;never+=Number(noOrder);buyers+=Number(purchases.length>0);repeat+=Number(purchases.length>1);
   const m=month(c.createdAt);if(m){const a=months.get(m)||[0,0,0];a[0]++;a[1]+=Number(noOrder);a[2]+=Number(purchases.length>0);months.set(m,a);}
   rows.push([str(c.customerId),str(c.id),str(c.name),email(c.email),str(c.phone),str(c.address),JSON.stringify((Array.isArray(c.savedDeliveryAddresses)?c.savedDeliveryAddresses:[]).map((a:any)=>({city:str(a.city),pincode:str(a.pincode),deliveryAddress:str(a.deliveryAddress)}))),str(c.createdAt),str(c.updatedAt),Boolean(c.isVerified),str(c.bannedUntil),c.marketingConsent===true?'Opted in':'Not recorded / no consent',linked.length,completed.length,cancelled.length,linked.length-completed.length-cancelled.length,linked.filter(paid).reduce((s,o)=>s+number(o.totalAmount),0),purchases.length?Math.round(total/purchases.length*100)/100:0,linked.map(o=>str(o.createdAt)).sort().at(-1)||'',purchases.length>1,noOrder]);
  }
  return [{name:'JB Registered Users',rows},{name:'JB User Summary',rows:[['Metric','Value'],['Registered accounts',cs.length],['Never ordered',never],['Purchased accounts',buyers],['Repeat buyers',repeat],['Conversion rate (%)',cs.length?Math.round(buyers/cs.length*10000)/100:0],['Last sync (UTC)',now],['Marketing','Only explicit opt-in may be used for advertising.']]},{name:'JB Monthly Users',rows:[['Registration month','New accounts','Never ordered (current)','Purchased (current)'],...[...months].sort().map(([m,a])=>[m,...a])],chart:{title:'Monthly registration cohorts',series:[1,2,3]}}];
 }
 const rows:Cell[][]=[['Order ID','Internal ID','Customer ID','Placed','Updated','Type','Status','Customer','Email','Phone','Address','City','PIN','Items','Quantity','Subtotal','Discount','Coupon','Delivery charged','COD fee','Order total','Payment method','Payment status','Paid at','Confirmed paid amount','Courier','AWB','Carrier status','Expected delivery','Actual courier cost','Manufacturing cost','Packaging cost','Refund amount','Cancellation by','Cancelled at','Refund pending','Recorded contribution']];
 const items:Cell[][]=[['Order ID','Product ID','Product','Size','Quantity','Unit price','Line total','Order status']];
 const months=new Map<string,number[]>(),products=new Map<string,number[]>(),statuses=new Map<string,number>();let gross=0,received=0,cancelled=0,unpaid=0,cod=0,missingCosts=0;
 for(const o of os){
  const c=o.customer||{},p=o.payment||{},s=o.courierShipment||{},cost=o.costs||{};
  const lines=Array.isArray(o.items)?o.items:[],quantity=lines.reduce((a:number,x:any)=>a+number(x.quantity),0);
  const actualCourier=money(cost.courier??s.actualCourierFee),manufacturing=money(cost.manufacturing),packaging=money(cost.packaging),refund=money(p.refundAmount);
  const known=typeof actualCourier==='number'&&typeof manufacturing==='number'&&typeof packaging==='number'&&typeof refund==='number';
  const collection=paid(o)?number(o.totalAmount):0,contribution=paid(o)&&known?Math.round((collection-Number(actualCourier)-Number(manufacturing)-Number(packaging)-Number(refund))*100)/100:'';
  if(valid(o)){gross+=number(o.totalAmount);if(!paid(o)){unpaid+=number(o.totalAmount);if(p.method==='COD')cod+=number(o.totalAmount);}if(!known)missingCosts++;}
  received+=collection;cancelled+=Number(o.status==='Cancelled');statuses.set(str(o.status),(statuses.get(str(o.status))||0)+1);
  const m=month(o.createdAt);if(m){const a=months.get(m)||[0,0,0,0,0];a[0]++;a[1]+=valid(o)?number(o.totalAmount):0;a[2]+=collection;a[3]+=Number(o.status==='Cancelled');a[4]+=valid(o)&&!paid(o)?number(o.totalAmount):0;months.set(m,a);}
  rows.push([str(o.orderNumber),str(o.id),str(o.customerId),str(o.createdAt),str(o.updatedAt),o.orderType||'Standard',str(o.status),str(c.fullName),email(c.email),str(c.phone),str(c.deliveryAddress),str(c.city),str(c.pincode),lines.map((x:any)=>x.quantity+' × '+str(x.bouquet?.title)).join('; '),quantity,standard(o)?money(o.subtotal):'',money(o.discountAmount),str(o.couponCode),money(o.deliveryFee),money(o.codHandlingCharge),standard(o)?money(o.totalAmount):'',str(p.method),str(p.paymentStatus),str(p.paidAt),collection,str(s.provider),str(s.waybill),str(s.trackingStatus),str(s.promisedDeliveryDate||o.shippingEstimate?.estimatedDeliveryDate),actualCourier,manufacturing,packaging,refund,str(o.cancelledBy),str(o.cancelledAt),Boolean(o.refundPending),contribution]);
  for(const x of lines){const title=str(x.bouquet?.title),qty=number(x.quantity),price=number(x.bouquet?.price);items.push([str(o.orderNumber),str(x.bouquet?.id),title,str(x.selectedSize),qty,price,qty*price,str(o.status)]);if(valid(o)){const a=products.get(title)||[0,0];a[0]+=qty;a[1]+=qty*price;products.set(title,a);}}
 }
 return [{name:'JB Website Orders',rows},{name:'JB Order Items',rows:items},{name:'JB Order Summary',rows:[['Metric','Value'],['Orders / enquiries',os.length],['Cancelled',cancelled],['Non-cancelled standard order value',gross],['Confirmed paid order value',received],['Unpaid non-cancelled order value',unpaid],['COD outstanding (not verified)',cod],['Orders with incomplete cost/refund records',missingCosts],['Last sync (UTC)',now],['Note','Paid value uses Verified status; not a bank reconciliation. Missing costs are blank. Contribution excludes overhead and tax. Monthly values are grouped by order date, not cash receipt date.']]},{name:'JB Monthly Orders',rows:[['Order month','Orders / enquiries','Order value','Confirmed paid value','Cancelled','Unpaid value'],...[...months].sort().map(([m,a])=>[m,...a])],chart:{title:'Monthly order value and confirmed payments',series:[2,3,5]}},{name:'JB Best Sellers',rows:[['Product','Units ordered','Gross line value'],...[...products].sort((a,b)=>b[1][0]-a[1][0]).map(([k,a])=>[k,...a])],chart:{title:'Units ordered by product',series:[1]}},{name:'JB Order Status',rows:[['Status','Count'],...[...statuses].map(([k,v])=>[k,v])],chart:{title:'Order status distribution',series:[1]}}];
}
const running=new Set<string>();
async function googleToken(){
 const config=JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON||'{}');
 if(typeof config.client_email!=='string'||typeof config.private_key!=='string')throw Error('Google Sheets credentials are not configured.');
 const now=Math.floor(Date.now()/1000),encode=(x:any)=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const body=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:config.client_email,scope:'https://www.googleapis.com/auth/spreadsheets',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const assertion=body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),config.private_key).toString('base64url');
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Google service account authentication failed.');
 const data=await response.json() as any;if(!data.access_token)throw Error('Google authentication failed.');return String(data.access_token);
}
export async function syncGoogleSheets(kind:'users'|'orders',customers:any[],orders:any[]){
 const id=process.env[kind==='users'?'GOOGLE_USERS_SHEET_ID':'GOOGLE_ORDERS_SHEET_ID']?.trim();
 if(!id||!/^[A-Za-z0-9_-]+$/.test(id))throw Error('Spreadsheet ID is not configured.');
 if(process.env.GOOGLE_USERS_SHEET_ID?.trim()===process.env.GOOGLE_ORDERS_SHEET_ID?.trim())throw Error('Use two different spreadsheets.');
 if(running.has(id))throw Error('A synchronization is already running.');
 running.add(id);
 try{
  const tabs=buildSheetTabs(kind,customers,orders),token=await googleToken();
  const root='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id);
  async function call(path:string,body?:any){const r=await fetch(root+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('Google Sheets request failed (HTTP '+r.status+'). Check API and Editor access.');return r.json() as Promise<any>;}
  const meta=await call('?fields=sheets(properties(sheetId,title,gridProperties),charts(chartId,spec(title)) )'.replaceAll(' ',''));
  const existing=new Map<string,any>((meta.sheets||[]).map((s:any)=>[s.properties.title,s]));
  const used=new Set<number>((meta.sheets||[]).map((s:any)=>s.properties.sheetId));
  const requests:any[]=[];
  for(const tab of tabs){
   const prior=existing.get(tab.name);let sheetId=prior?.properties.sheetId;
   if(sheetId===undefined){do{sheetId=crypto.randomInt(1,2147483647);}while(used.has(sheetId));used.add(sheetId);requests.push({addSheet:{properties:{sheetId,title:tab.name,gridProperties:{rowCount:Math.max(100,tab.rows.length+5),columnCount:Math.max(26,tab.rows[0].length+2),frozenRowCount:1}}}});}
   else{requests.push({updateSheetProperties:{properties:{sheetId,gridProperties:{rowCount:Math.max(100,tab.rows.length+5),columnCount:Math.max(26,tab.rows[0].length+2),frozenRowCount:1}},fields:'gridProperties(rowCount,columnCount,frozenRowCount)'}});for(const chart of prior.charts||[])if(chart.spec?.title?.startsWith('JB: '))requests.push({deleteEmbeddedObject:{objectId:chart.chartId}});}
   const range={sheetId,startRowIndex:0,endRowIndex:Math.max(100,tab.rows.length+5),startColumnIndex:0,endColumnIndex:Math.max(26,tab.rows[0].length+2)};
   requests.push({updateCells:{range,rows:tab.rows.map(row=>({values:row.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:typeof v==='boolean'?{boolValue:v}:{stringValue:String(v).slice(0,45000)}}))})),fields:'userEnteredValue'}});
   requests.push({repeatCell:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:tab.rows[0].length},cell:{userEnteredFormat:{backgroundColor:{red:.29,green:.06,blue:.13},textFormat:{bold:true,foregroundColor:{red:1,green:1,blue:1}},wrapStrategy:'WRAP'}},fields:'userEnteredFormat'}});
   requests.push({autoResizeDimensions:{dimensions:{sheetId,dimension:'COLUMNS',startIndex:0,endIndex:tab.rows[0].length}}});
   if(tab.chart&&tab.rows.length>1){const source=(col:number)=>({sourceRange:{sources:[{sheetId,startRowIndex:0,endRowIndex:tab.rows.length,startColumnIndex:col,endColumnIndex:col+1}]}});requests.push({addChart:{chart:{spec:{title:'JB: '+tab.chart.title,basicChart:{chartType:'COLUMN',legendPosition:'BOTTOM_LEGEND',headerCount:1,domains:[{domain:source(0)}],series:tab.chart.series.map(col=>({series:source(col),targetAxis:'LEFT_AXIS'}))}},position:{overlayPosition:{anchorCell:{sheetId,rowIndex:1,columnIndex:tab.rows[0].length+1},widthPixels:620,heightPixels:330}}}}});}
  }
  await call(':batchUpdate',{requests});
  return {rows:tabs[0].rows.length-1,tabs:tabs.map(t=>t.name),url:'https://docs.google.com/spreadsheets/d/'+id+'/edit'};
 }finally{running.delete(id);}
}
