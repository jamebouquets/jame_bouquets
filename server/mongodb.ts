import {productWrite} from './productWrite';
import {orderMailAdd} from '../shared/orderMail';
import {savePrivatePayout} from './refundPayout';
import {payoutEditable,type RefundPayout} from '../shared/refundPayout';
import { isStockAdjustmentAmount } from '../shared/stockRules';
import {productSizeFor as rewardSizeFor,hasProductSizes as rewardHasSizes} from '../shared/productSizes';
import {customerRewards} from './rewards';
import {qualifyingOrders} from '../shared/rewards';
import {canPermanentlyDeleteOrder,orderSequenceKey,highestOrderSequence} from '../shared/accountOrderRules';
import {accountBanned,canCancelOrder,canDeleteOrder,refundTotal,refundDeadline,canRequestRefund,canRequestDelayedCancellation,dispatchTime} from '../shared/accountOrderRules';
import { DELIVERY_ADDRESS_LIMIT, normalizeDeliveryAddressBook } from '../shared/deliveryAddress.js';
import 'dotenv/config';
import { MongoClient, Db } from 'mongodb';
import crypto from 'crypto';

// User's provided MongoDB Atlas Cluster URL & Database from environment variable
export const DEFAULT_MONGODB_URI = process.env.MONGODB_URI || '';
export const DEFAULT_DB_NAME = process.env.MONGODB_DB_NAME || 'jerrysgarden';

let activeUri = DEFAULT_MONGODB_URI;
let activeDbName = DEFAULT_DB_NAME;

let client: MongoClient | null = null;
let db: Db | null = null;
let connecting:Promise<Db|null>|undefined;
let lastConnectionError: string | null = null;


function identityDigest(kind:string,value:string){
 const secret=process.env.REWARD_REGISTRY_SECRET||process.env.AUTH_SECRET;
 if(!secret)throw Error('Reward identity registry is unavailable');
 let normalized=value.trim().toLowerCase();
 if(kind==='phone'){normalized=normalized.replace(/\D/g,'');if(normalized.length===12&&normalized.startsWith('91'))normalized=normalized.slice(2);if(normalized.length<10)return '';}
 return normalized?crypto.createHmac('sha256',secret).update('jame-reward-registry-v1:'+kind+':'+normalized).digest('hex'):'';
}
function identityHashes(account:any){return {emailHash:identityDigest('email',String(account.email||'')),phoneHash:identityDigest('phone',String(account.phone||''))};}
export async function accountOrderFilter(database:Db,email:string,session?:import('mongodb').ClientSession){
 const normalized=email.trim().toLowerCase(),account=await database.collection('customers').findOne({email:normalized},{session});
 if(!account)return {customerEmail:normalized,customerId:'__no_account__'};
 if(!account.customerId)return {customerEmail:normalized,customerId:{$exists:false},createdAt:{$gte:account.createdAt||'9999'}};
 return {customerEmail:normalized,$or:[{customerId:account.customerId},{customerId:{$exists:false},createdAt:{$gte:account.createdAt||'9999'}}]};
}
export async function setAccountDeletion(email:string,action:'request'|'withdraw'){
 const database=await getMongoDb();if(!database||!client)return null;
 let updated:any=null;
 await client.withSession(session=>session.withTransaction(async()=>{
  const account=await database.collection('customers').findOne({email},{session});if(!account)return;
  if(action==='request'&&account.accountDeletion){updated=sanitizeCustomer(account);return;}
  const settings=await database.collection('reward_restriction_settings').findOne({key:'active'},{session});
  const days=Number.isInteger(settings?.waitingDays)?Math.min(90,Math.max(7,settings!.waitingDays)):30;
  const patch=action==='request'?{$set:{accountDeletion:{requestedAt:new Date().toISOString(),dueAt:new Date(Date.now()+days*86400000).toISOString()},...(account.marketingPreference?.subscribed===true?{marketingPreference:{...account.marketingPreference,subscribed:false,source:'profile',recordedAt:new Date().toISOString()}}:{})}}:{$unset:{accountDeletion:''}};
  for(const name of ['customers','Customerinfo']){const row=await database.collection(name).findOneAndUpdate({id:account.id},patch as any,{session,returnDocument:'after'});if(name==='customers')updated=sanitizeCustomer(row);}
  await database.collection('admin_audit').insertOne({action:'customer_deletion_'+action,targetId:account.id,actor:'customer',at:new Date().toISOString()},{session});
 }));
 return updated;
}
export async function finalizeAccountDeletion(id:string,actor:string,requireDue=true){
 const database=await getMongoDb();if(!database||!client)return false;
 let done=false;
 await client.withSession(session=>session.withTransaction(async()=>{
  const customers=database.collection('customers');const account=await customers.findOne({id},{session});if(!account)return;
  if(requireDue&&(!account.accountDeletion||String(account.accountDeletion.dueAt)>new Date().toISOString()))return;
  // Write the account to serialize against checkout before checking open obligations.
  await customers.updateOne({id},{$inc:{rewardRevision:1}},{session});
  const filter=await accountOrderFilter(database,account.email,session);
  const open=await database.collection('orders').findOne({...filter,$and:[{$or:[{status:{$nin:['Delivered','Cancelled']}},{refundPending:true},{'delayedCancellation.status':{$in:['Cancellation Requested','Under Review','Cancellation Approved','Return to Origin Requested','Return in Transit','Return Received','Parcel Lost','Refund Initiated','Refund Failed']}},{'returnRequest.status':{$in:['Requested','Pending','Approved']}},{status:'Delivered','payment.paymentStatus':{$in:['Awaiting Confirmation','Pending on Delivery']}}]}]},{session});
  if(open)return;
  const hashes=identityHashes(account);const now=new Date().toISOString();
  await database.collection('deleted_reward_identities').updateOne({previousCustomerId:account.customerId||account.id},{$setOnInsert:{previousCustomerId:account.customerId||account.id,...hashes,requestedAt:account.accountDeletion?.requestedAt||now,completedAt:now,reason:'previous_account_deleted',active:true}},{upsert:true,session});
  for(const name of ['customers','Customerinfo'])await database.collection(name).deleteMany({id},{session});
  await database.collection('admin_audit').insertOne({action:'customer_deletion_completed',targetId:id,actor,at:now},{session});
  done=true;
 }));
 return done;
}
export async function processDueAccountDeletions(){
 const database=await getMongoDb();if(!database)return;
 const rows=await database.collection('customers').find({'accountDeletion.dueAt':{$lte:new Date().toISOString()}},{projection:{id:1}}).limit(25).toArray();
 for(const row of rows)try{await finalizeAccountDeletion(row.id,'scheduled');}catch{console.warn('Account deletion deferred');}
}

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(actual, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sanitizeCustomer(doc: any) {
  if (!doc) return doc;
  const { password, passwordHash, _id, ...safe } = doc;
  return safe;
}


export function setCustomMongoUri(uri: string, dbName?: string) {
  if (uri && uri.trim()) {
    activeUri = uri.trim();
    if (dbName && dbName.trim()) {
      activeDbName = dbName.trim();
    }
    // Disconnect existing client so next call reconnects with new URI
    if (client) {
      try {
        client.close();
      } catch {
        // ignore
      }
      client = null;
      db = null;
    }
  }
}

export function getActiveMongoConfig() {
  const currentUri = activeUri || process.env.MONGODB_URI || '';
  // Mask connection string completely to protect cluster host and credentials from frontend exposure
  const isConfigured = Boolean(currentUri);
  return {
    uri: isConfigured ? 'mongodb+srv://[secured-cluster-configured]' : 'Not configured (Set MONGODB_URI in .env)',
    database: activeDbName,
  };
}

/**
 * Connect to MongoDB Atlas
 */
export async function getMongoDb(): Promise<Db | null> {
  if(db && client)return db;
  if(!connecting)connecting=connectOnce().finally(()=>{connecting=undefined;});
  return connecting;
}

async function connectOnce():Promise<Db|null>{
  const uri = activeUri;
  if (!uri) {
    return null;
  }

  if (db && client) {
    return db;
  }

  try {
    const mongoClient = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 8000,
    });

    await mongoClient.connect();
    client = mongoClient;
    db = client.db(activeDbName);
    lastConnectionError = null;

    console.log(`[MongoDB Atlas] Successfully connected to database: "${db.databaseName}"`);

    // Ensure collections and indexes
    try {
      await db.collection('customers').createIndex({ email: 1 }, { unique: true });
      await db.collection('Customerinfo').createIndex({ email: 1 });
      await db.collection('products').createIndex({ id: 1 }, { unique: true });
      await db.collection('bouquets').createIndex({ id: 1 }, { unique: true });
      await db.collection('orders').createIndex({ id: 1 }, { unique: true });
      // Preserve the live database's existing unique index during parallel deployment.
      // Index option changes belong in explicit maintenance, never startup.
      await db.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
      await db.collection('coupons').createIndex({ code: 1 }, { unique: true });
    } catch (idxErr) {
      console.warn('[MongoDB Atlas] Index note:', idxErr);
    }

    return db;
  } catch (error: any) {
    const rawError = error.message || 'Failed to connect to MongoDB Atlas';
    
    // Check if error is Atlas Network Access IP Whitelist firewall block (SSL Alert 80)
    if (
      rawError.includes('SSL alert number 80') ||
      rawError.includes('tlsv1 alert internal error') ||
      rawError.includes('MongoServerSelectionError')
    ) {
      lastConnectionError =
        'IP Access Denied by Atlas Firewall: Your MongoDB Atlas cluster requires whitelisting incoming IPs. In MongoDB Atlas -> Network Access -> Add IP Address -> Select "Allow Access from Anywhere" (0.0.0.0/0).';
    } else {
      lastConnectionError = rawError;
    }

    console.error('[MongoDB Atlas] Connection Error:', lastConnectionError);
    client = null;
    db = null;
    return null;
  }
}

/**
 * Check MongoDB Atlas status & collection metrics
 */
export async function getMongoStatus() {
  const database = await getMongoDb();
  if (!database) {
    return {
      configured: true,
      connected: false,
      database: activeDbName,
      activeConfig: getActiveMongoConfig(),
      message: lastConnectionError?.includes('IP Access Denied')
        ? "MongoDB Atlas is configured, but access was denied by your cluster IP whitelist. Allow only your hosting service's trusted outbound network or use a private endpoint in MongoDB Atlas."
        : 'Configured, but connection to MongoDB Atlas failed.',
      error: lastConnectionError,
      ipWhitelistRequired: lastConnectionError?.includes('IP Access Denied'),
      counts: {
        customers: 0,
        Customerinfo: 0,
        products: 0,
        bouquets: 0,
        orders: 0,
      },
    };
  }

  try {
    const [customersCount, customerInfoCount, productsCount, bouquetsCount, ordersCount] = await Promise.all([
      database.collection('customers').countDocuments().catch(() => 0),
      database.collection('Customerinfo').countDocuments().catch(() => 0),
      database.collection('products').countDocuments().catch(() => 0),
      database.collection('bouquets').countDocuments().catch(() => 0),
      database.collection('orders').countDocuments().catch(() => 0),
    ]);

    const existingCollections = await database.listCollections().toArray();

    return {
      configured: true,
      connected: true,
      database: database.databaseName,
      activeConfig: getActiveMongoConfig(),
      message: 'Connected to MongoDB Atlas cluster.',
      error: null,
      existingCollections: existingCollections.map((c) => c.name),
      counts: {
        customers: customersCount,
        Customerinfo: customerInfoCount,
        products: productsCount,
        bouquets: bouquetsCount,
        orders: ordersCount,
      },
    };
  } catch (err: any) {
    return {
      configured: true,
      connected: false,
      database: database.databaseName,
      activeConfig: getActiveMongoConfig(),
      message: 'Error querying collections.',
      error: err.message,
      counts: { customers: 0, Customerinfo: 0, products: 0, bouquets: 0, orders: 0 },
    };
  }
}

/**
 * Build & initialize Collections for Customers and Products / Bouquets, Orders & Settings
 */
export async function buildCollections(initialSeedData?: {
  customers?: any[];
  bouquets?: any[];
  orders?: any[];
  settings?: any;
}) {
  const database = await getMongoDb();
  if (!database) {
    throw new Error(lastConnectionError || 'MongoDB Atlas not connected');
  }

  const existing = await database.listCollections().toArray();
  const existingNames = new Set(existing.map((c) => c.name));

  const targetCollections = ['customers', 'Customerinfo', 'products', 'bouquets', 'orders', 'settings'];
  const created: string[] = [];

  for (const colName of targetCollections) {
    if (!existingNames.has(colName)) {
      try {
        await database.createCollection(colName);
        created.push(colName);
        console.log(`[MongoDB Atlas] Created collection: "${colName}"`);
      } catch (err: any) {
        console.warn(`[MongoDB Atlas] Note creating ${colName}:`, err.message);
      }
    }
  }

  // Create indexes
  try {
    await database.collection('customers').createIndex({ email: 1 }, { unique: true });
    await database.collection('Customerinfo').createIndex({ email: 1 });
    await database.collection('products').createIndex({ id: 1 }, { unique: true });
    await database.collection('bouquets').createIndex({ id: 1 }, { unique: true });
    await database.collection('orders').createIndex({ id: 1 }, { unique: true });
    try { await database.collection('orders').dropIndex('orderNumber_1'); } catch { /* index may not exist */ }
    await database.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
  } catch (idxErr) {
    console.warn('[MongoDB Atlas] Index setup note:', idxErr);
  }

  // Seed Data if provided
  const results: Record<string, any> = {
    collectionsCreated: created,
  };

  if (initialSeedData?.customers && initialSeedData.customers.length > 0) {
    for (const c of initialSeedData.customers) {
      const { password, passwordHash, ...rest } = c;
      const doc: any = { ...rest, email: c.email.toLowerCase().trim(), updatedAt: new Date().toISOString() };
      if (passwordHash) doc.passwordHash = passwordHash;
      else if (password) doc.passwordHash = hashPassword(password);
      await database.collection('customers').updateOne({ email: doc.email }, { $set: doc, $unset: { password: '' } }, { upsert: true });
      await database.collection('Customerinfo').updateOne({ email: doc.email }, { $set: doc, $unset: { password: '' } }, { upsert: true });
    }
  }

  if (initialSeedData?.bouquets && initialSeedData.bouquets.length > 0) {
    for (const b of initialSeedData.bouquets) {
      const doc = { ...b, updatedAt: new Date().toISOString() };
      await database.collection('bouquets').updateOne({ id: b.id }, { $set: doc }, { upsert: true });
      await database.collection('products').updateOne({ id: b.id }, { $set: doc }, { upsert: true });
    }
  }

  if (initialSeedData?.orders && initialSeedData.orders.length > 0) {
    for (const o of initialSeedData.orders) {
      const doc = { ...o, updatedAt: new Date().toISOString() };
      await database.collection('orders').updateOne({ id: o.id }, { $set: doc }, { upsert: true });
    }
  }

  if (initialSeedData?.settings) {
    await database
      .collection('settings')
      .updateOne(
        { key: 'store_settings' },
        { $set: { key: 'store_settings', data: initialSeedData.settings, updatedAt: new Date().toISOString() } },
        { upsert: true }
      );
  }

  const [cCount, ciCount, pCount, bCount, oCount] = await Promise.all([
    database.collection('customers').countDocuments().catch(() => 0),
    database.collection('Customerinfo').countDocuments().catch(() => 0),
    database.collection('products').countDocuments().catch(() => 0),
    database.collection('bouquets').countDocuments().catch(() => 0),
    database.collection('orders').countDocuments().catch(() => 0),
  ]);

  results.counts = {
    customers: cCount,
    Customerinfo: ciCount,
    products: pCount,
    bouquets: bCount,
    orders: oCount,
  };

  return results;
}

/**
 * Extra dedicated code requested by user:
 * Build collections for Customers and Products with indexes, schemas, and initial records
 */
export async function buildCollectionsForCustomersAndProducts(customSeed?: {
  customers?: any[];
  products?: any[];
  bouquets?: any[];
}) {
  const database = await getMongoDb();
  if (!database) {
    throw new Error(lastConnectionError || 'MongoDB Atlas not connected');
  }

  console.log(`[MongoDB Atlas] Building dedicated collections for customers and products on: ${database.databaseName}...`);

  // 1. Ensure 'customers', 'products', 'Customerinfo', 'bouquets', 'orders', 'settings' exist
  const existing = await database.listCollections().toArray();
  const existingNames = new Set(existing.map((c) => c.name));
  const createdCollections: string[] = [];

  const requiredCollections = ['customers', 'products', 'Customerinfo', 'bouquets', 'orders', 'settings'];
  for (const name of requiredCollections) {
    if (!existingNames.has(name)) {
      try {
        await database.createCollection(name);
        createdCollections.push(name);
        console.log(`[MongoDB Atlas] Created collection: "${name}"`);
      } catch (err: any) {
        console.warn(`[MongoDB Atlas] Note creating collection "${name}":`, err.message);
      }
    }
  }

  // 2. Build indexes for fast lookups & unique constraints
  try {
    await database.collection('customers').createIndex({ email: 1 }, { unique: true });
    await database.collection('customers').createIndex({ id: 1 });
    await database.collection('Customerinfo').createIndex({ email: 1 });
    await database.collection('products').createIndex({ id: 1 }, { unique: true });
    await database.collection('bouquets').createIndex({ id: 1 }, { unique: true });
    await database.collection('orders').createIndex({ id: 1 }, { unique: true });
    try { await database.collection('orders').dropIndex('orderNumber_1'); } catch { /* index may not exist */ }
    await database.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
  } catch (idxErr: any) {
    console.warn('[MongoDB Atlas] Index setup notice:', idxErr.message);
  }

  // 3. Seed customers if custom seed provided or if collection is empty
  const customersCount = await database.collection('customers').countDocuments();
  if (customSeed?.customers && customSeed.customers.length > 0) {
    for (const c of customSeed.customers) {
      const email = c.email?.toLowerCase().trim();
      if (email) {
        const { password, passwordHash, ...rest } = c;
        const doc: any = { ...rest, email, updatedAt: new Date().toISOString() };
        if (passwordHash) doc.passwordHash = passwordHash;
        else if (password) doc.passwordHash = hashPassword(password);
        await database.collection('customers').updateOne({ email }, { $set: doc, $unset: { password: '' } }, { upsert: true });
        await database.collection('Customerinfo').updateOne({ email }, { $set: doc, $unset: { password: '' } }, { upsert: true });
      }
    }
  }

  // 4. Seed products if custom seed provided or if collection is empty
  const productsCount = await database.collection('products').countDocuments();
  const seedProducts = customSeed?.products || customSeed?.bouquets;
  if (seedProducts && seedProducts.length > 0) {
    for (const p of seedProducts) {
      const doc = { ...p, updatedAt: new Date().toISOString() };
      await database.collection('products').updateOne({ id: p.id }, { $set: doc }, { upsert: true });
      await database.collection('bouquets').updateOne({ id: p.id }, { $set: doc }, { upsert: true });
    }
  }

  const [finalCustomersCount, finalProductsCount, finalBouquetsCount, finalOrdersCount] = await Promise.all([
    database.collection('customers').countDocuments(),
    database.collection('products').countDocuments(),
    database.collection('bouquets').countDocuments(),
    database.collection('orders').countDocuments(),
  ]);

  const allCols = await database.listCollections().toArray();

  return {
    success: true,
    message: `Collections for customers and products verified & built successfully in MongoDB Atlas database "${database.databaseName}".`,
    database: database.databaseName,
    createdCollections,
    allCollections: allCols.map((c) => c.name),
    counts: {
      customers: finalCustomersCount,
      products: finalProductsCount,
      bouquets: finalBouquetsCount,
      orders: finalOrdersCount,
    },
  };
}

/**
 * Seed data into MongoDB Atlas
 */
export async function seedMongoCollections(initialData: {
  customers?: any[];
  bouquets?: any[];
  orders?: any[];
  settings?: any;
}) {
  return await buildCollections(initialData);
}

// ---------------- CUSTOMERS ----------------

export async function mongoGetCustomers() {
  const database = await getMongoDb();
  if (!database) return null;

  let docs = await database
    .collection('customers')
    .find({}, { projection: { password: 0, passwordHash: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  if (!docs || docs.length === 0) {
    // Check Customerinfo collection as fallback
    docs = await database
      .collection('Customerinfo')
      .find({}, { projection: { password: 0, passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
  }

  return docs;
}

export async function mongoFindCustomerByEmail(email: string) {
  const database = await getMongoDb();
  if (!database) return null;

  const normalized = email.toLowerCase().trim();
  let user = await database.collection('customers').findOne({ email: normalized });
  if (!user) {
    user = await database.collection('Customerinfo').findOne({ email: normalized });
  }
  return sanitizeCustomer(user);
}

export async function mongoSaveCustomer(customerData: {
  needsBasicDetails?:boolean;
  signupConsent?: import('../shared/signupConsent').SignupConsent;
  marketingPreference?: import('../shared/marketingConsent').MarketingPreference;
  id?: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  password?: string;
  isVerified?: boolean;
}) {
  const database = await getMongoDb();
  if (!database) return null;
  const normalizedEmail = customerData.email.toLowerCase().trim();
  const now = new Date().toISOString();
  const existing =
    (await database.collection('customers').findOne({ email: normalizedEmail })) ||
    (await database.collection('Customerinfo').findOne({ email: normalizedEmail }));
  const passwordHash = customerData.password ? hashPassword(customerData.password) : undefined;

  if (existing) throw Object.assign(new Error('Account already exists'), { code: 11000 });

  const serial = await database.collection('identity_counters').findOneAndUpdate({ _id: 'customer' as any }, { $inc: { count: 1 } }, { upsert: true, returnDocument: 'after' });
  if (!serial?.count) throw new Error('Customer ID allocation failed');
  const customerSerial = Number(serial.count);
  const registrationDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date()).replaceAll('/', '');
  const newCustomer: any = {
    id: customerData.id || `usr-${crypto.randomUUID()}`,
    customerId: `C-${registrationDate}#${customerSerial}`, customerSerial,
    name: customerData.name.trim(), email: normalizedEmail,
    phone: customerData.phone || '', address: customerData.address || '',
    passwordHash: passwordHash || '', sessionVersion:crypto.randomUUID(), isVerified: customerData.isVerified ?? true,
    createdAt: now, updatedAt: now,
    ...(customerData.needsBasicDetails?{needsBasicDetails:true}:{}),
    ...(customerData.signupConsent?{signupConsent:customerData.signupConsent}:{}),
    ...(customerData.marketingPreference?{marketingPreference:customerData.marketingPreference}:{}),
  };
  if(!client)throw Error('Database unavailable');
  const hashes=identityHashes(newCustomer);
  await client.withSession(session=>session.withTransaction(async()=>{
    const matched=await database.collection('deleted_reward_identities').findOne({active:true,$or:[{emailHash:hashes.emailHash},...(hashes.phoneHash?[{phoneHash:hashes.phoneHash}]:[])]},{session});
    if(matched)newCustomer.rewardRestriction={reason:matched.emailHash===hashes.emailHash?'previous_account_deleted':'identity_review_required'};
    await database.collection('customers').insertOne({...newCustomer},{session});
    await database.collection('Customerinfo').insertOne({...newCustomer},{session});
  }));
  return sanitizeCustomer(newCustomer);
}

export async function mongoCompleteBasicDetails(email:string,name:string,phone:string,consent:import('../shared/signupConsent').SignupConsent,marketingPreference?:import('../shared/marketingConsent').MarketingPreference){
  const database=await getMongoDb();
  if(!database||!client)return null;
  let result=null;
  await client.withSession(session=>session.withTransaction(async()=>{
    const filter={email,needsBasicDetails:true};
    const current=await database.collection('customers').findOne({email},{session});
    if(!current)return;
    if(!current.needsBasicDetails){if(current.phone===phone&&current.name===name)result=sanitizeCustomer(current);return;}
    const hashes=identityHashes({...current,email,phone});
    const restricted=await database.collection('deleted_reward_identities').findOne({active:true,phoneHash:hashes.phoneHash},{session});
    const patch={name,phone,signupConsent:consent,needsBasicDetails:false,...(!current.marketingPreference&&marketingPreference?{marketingPreference}:{}),updatedAt:new Date().toISOString(),...(restricted&&!current.rewardRestriction?{rewardRestriction:{reason:'identity_review_required'}}:{})};
    const updated=await database.collection('customers').findOneAndUpdate(filter,{$set:patch},{session,returnDocument:'after'});
    await database.collection('Customerinfo').updateOne(filter,{$set:patch},{session});
    result=sanitizeCustomer(updated);
  }));
  return result;
}

export async function mongoSetMarketingPreference(email:string,preference:import('../shared/marketingConsent').MarketingPreference){
  const database=await getMongoDb();
  if(!database||!client)return false;
  let saved=false;
  await client.withSession(session=>session.withTransaction(async()=>{
    const filter={email,isVerified:true,...(preference.subscribed?{accountDeletion:{$exists:false},needsBasicDetails:{$ne:true}}:{})};
    const patch={$set:{marketingPreference:preference}};
    const updated=await database.collection('customers').findOneAndUpdate(filter,patch,{session,returnDocument:'after'});
    if(!updated)return;
    await database.collection('Customerinfo').updateOne({id:updated.id},patch,{session});
    saved=true;
  }));
  return saved;
}

export async function mongoResetCustomerPassword(email:string,password:string,expectedId:string){
 const database=await getMongoDb();if(!database||!client)return false;
 let changed=false;
 await client.withSession(session=>session.withTransaction(async()=>{
  const filter={email,id:expectedId};
  const account=await database.collection('customers').findOne(filter,{session})||await database.collection('Customerinfo').findOne(filter,{session});
  if(!account||!account.isVerified)return;
  const patch={passwordHash:hashPassword(password),sessionVersion:crypto.randomUUID(),updatedAt:new Date().toISOString()};
  for(const name of ['customers','Customerinfo'])await database.collection(name).updateOne(filter,{$set:patch,$unset:{password:''}},{session});
  changed=true;
 }));
 return changed;
}
export async function mongoVerifyCustomerLogin(email: string, password: string) {
  const database = await getMongoDb();
  if (!database) return null;
  const normalizedEmail = email.toLowerCase().trim();
  let user: any = await database.collection('customers').findOne({ email: normalizedEmail });
  if (!user) user = await database.collection('Customerinfo').findOne({ email: normalizedEmail });
  if (!user) return { success: false, reason: 'NOT_FOUND' };
  if(accountBanned(user.bannedUntil))return {success:false,reason:'BANNED'};

  let valid = Boolean(user.passwordHash && verifyPassword(password, user.passwordHash));
  // One-time migration for old plaintext records created by the previous version.
  if (!valid && user.password && user.password === password) {
    const passwordHash = hashPassword(password);
    await Promise.all([
      database.collection('customers').updateOne({ email: normalizedEmail }, { $set: { passwordHash }, $unset: { password: '' } }),
      database.collection('Customerinfo').updateOne({ email: normalizedEmail }, { $set: { passwordHash }, $unset: { password: '' } }),
    ]);
    valid = true;
  }
  if (!valid) return { success: false, reason: 'INVALID_PASSWORD' };
  return { success: true, user: sanitizeCustomer(user) };
}

// ---------------- PRODUCTS & BOUQUETS ----------------

export async function mongoGetBouquets() {
  const database = await getMongoDb();
  if (!database) return null;

  // The products collection is the one authoritative catalog.
  // Never resurrect products from a legacy bouquets collection after deletion.
  return await database.collection('products').find({}).sort({ createdAt: -1 }).toArray();
}

export async function mongoSaveBouquet(bouquet: any) {
  const database = await getMongoDb();
  if (!database) return null;

  if(!client)return null;
  const write=productWrite(bouquet,new Date().toISOString());
  return client.withSession(session=>session.withTransaction(async()=>{
    // Quantity belongs to stock operations. A stale editor must never write it back.
    const product=await database.collection('products').findOneAndUpdate(
      {id:bouquet.id},
      write,
      {session,upsert:true,returnDocument:'after'}
    );
    if(!product)throw Error('Product not saved');
    await database.collection('bouquets').updateOne({id:bouquet.id},
      {$set:{...write.$set,stockLeft:product.stockLeft,inStock:product.inStock!==false},$unset:{deliveryCost:''}},
      {session,upsert:true});
    return product;
  }));
}

// Keep the authoritative product and legacy mirror in the same transaction.
// Conditional increments prevent concurrent reductions from crossing zero.
export async function mongoAdjustProductStock(id: string, amount: number, direction: 'add' | 'reduce') {
  if (!isStockAdjustmentAmount(amount)) return null;
  const database = await getMongoDb();
  if (!database || !client) throw new Error('Database unavailable.');
  return await client.withSession(session => session.withTransaction(async () => {
    const bounds = direction === 'reduce'
      ? { $type: 'number' as const, $gte: amount, $lte: Number.MAX_SAFE_INTEGER }
      : { $type: 'number' as const, $gte: 0, $lte: Number.MAX_SAFE_INTEGER - amount };
    const updatedAt = new Date().toISOString();
    const product = await database.collection('products').findOneAndUpdate(
      { id, stockLeft: bounds },
      { $inc: { stockLeft: direction === 'reduce' ? -amount : amount },
        $set: { updatedAt, ...(direction === 'add' ? { inStock: true } : {}) } },
      { session, returnDocument: 'after' },
    );
    if (!product) return null;
    await database.collection('bouquets').updateOne(
      { id }, { $set: { stockLeft: product.stockLeft, updatedAt, ...(direction === 'add' ? { inStock: true } : {}) } }, { session },
    );
    return product;
  }));
}

export async function mongoDeleteBouquet(id: string) {
  const database = await getMongoDb();
  if (!database) return null;

  const [res1, res2] = await Promise.all([
    database.collection('bouquets').deleteOne({ id }),
    database.collection('products').deleteOne({ id }),
  ]);

  return (res1.deletedCount || 0) > 0 || (res2.deletedCount || 0) > 0;
}

// ---------------- ORDERS ----------------

export async function mongoGetOrders() {
  const database = await getMongoDb();
  if (!database) return null;

  return await database.collection('orders').find({}).sort({ createdAt: -1 }).toArray();
}

export async function mongoGetOrdersForCustomer(email: string) {
  const database = await getMongoDb();
  if (!database) return null;
  return await database.collection('orders').find(await accountOrderFilter(database,email)).sort({ createdAt: -1 }).toArray();
}

export async function mongoFindOrderForCustomer(orderNumber: string, customerEmail: string) {
  const database = await getMongoDb();
  if (!database) return null;
  return database.collection('orders').findOne({
    orderNumber: orderNumber.toUpperCase(),
    ...await accountOrderFilter(database,customerEmail),
  });
}

export async function mongoCreateOrder(
  order: any,
  stockReservations = new Map<string, { quantity: number; updatedAt: string | undefined }>(),
  expectedCoupon?: {id:string;code:string;updatedAt:string;singleUse?:boolean;expiresAt:string},
) {
  const database = await getMongoDb();
  if (!database) return null;

  if (!client) return null;
  const unavailable = new Error('Stock changed');
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date()).replaceAll('/', '');
  let savedOrder: any = null;
  const originalItems=order.items,originalReservations=new Map(stockReservations);
  try {
    await client.withSession(session => session.withTransaction(async () => {
      order.items=originalItems;delete order.rewardGift;stockReservations.clear();for(const [key,value] of originalReservations)stockReservations.set(key,value);
      const email = String(order.customerEmail || '').trim().toLowerCase();
      const account = email ? await database.collection('customers').findOne({ email }, { session }) : null;
      if(accountBanned(account?.bannedUntil))throw Error('ACCOUNT_BANNED');
      if(order.authenticatedCustomer===true&&!account)throw Error('ACCOUNT_UNAVAILABLE');
      if(account&&order.authenticatedCustomer===true)await database.collection('customers').updateOne({_id:account._id},{$inc:{checkoutRevision:1}},{session});
      if(account?.accountDeletion&&order.authenticatedCustomer===true)throw Error('ACCOUNT_DELETION_PENDING');
      // Serialize gift eligibility and redemption against simultaneous checkouts.
      if(account&&order.authenticatedCustomer===true&&account.isVerified&&order.orderType!=='Custom'){
        await database.collection('customers').updateOne({_id:account._id},{$inc:{rewardRevision:1}},{session});
        await database.collection('reward_restriction_settings').updateOne({key:'active'},{$inc:{checkoutRevision:1},$setOnInsert:{enabled:true}},{upsert:true,session});
        const rewards=await customerRewards(database,account,session);
        const tier=rewards.tiers.find(t=>t.unlocked&&!t.redeemed);
        if(tier){
          const gift=await database.collection('products').findOne({id:tier.productId,inStock:{$ne:false},stockLeft:{$gte:1}},{session});
          const variant=gift&&tier.size?rewardSizeFor(gift as any,tier.size):null;
          if(gift&&(tier.size?variant:!rewardHasSizes(gift as any))){
            const previous=stockReservations.get(tier.productId);
            if(Number(gift.stockLeft)>=(previous?.quantity||0)+1){
              stockReservations.set(tier.productId,{quantity:(previous?.quantity||0)+1,updatedAt:gift.updatedAt});
              order.items=[...order.items,{bouquet:{...gift,...(variant?{...variant.parcel,flowerCount:variant.flowerCount,imageUrl:variant.images?.[0]||gift.imageUrl}:{}),price:0},quantity:1,rewardGift:true,...(variant?{selectedSize:variant.size}:{})}];
              order.rewardGift={versionId:tier.versionId||rewards.versionId,tierId:tier.id,productId:tier.productId,title:tier.title,...(tier.size?{size:tier.size}:{})};
            }
          }
        }
      }
      const customerSerial = order.authenticatedCustomer === true && account?.customerSerial ? String(account.customerSerial) : 'G';
      const prefix = `O-${date}#${customerSerial}-`;
      const counterKey = customerSerial === 'G' ? prefix : `customer-orders:${customerSerial}`;
      // Atomic counter within order transaction.
      const counter = await database.collection('order_counters').findOneAndUpdate(
        { _id: counterKey as any }, { $inc: { count: 1 } }, { upsert: true, returnDocument: 'after', session },
      );
      const sequence = Number(counter?.count ?? 0);
      if (!sequence) throw new Error('Could not allocate an order number');
      const orderNumber = `${prefix}${sequence}`;
      for (const [id, { quantity, updatedAt }] of stockReservations) {
        const product = await database.collection('products').findOneAndUpdate(
          { id, inStock: { $ne: false }, stockLeft: { $gte: quantity }, updatedAt: updatedAt ?? { $exists: false } },
          { $inc: { stockLeft: -quantity } },
          { session, returnDocument: 'after' },
        );
        if (!product) throw unavailable;
        await database.collection('bouquets').updateOne({ id }, { $set: { stockLeft: product.stockLeft } }, { session });
      }
      savedOrder = { ...order, stockReserved:stockReservations.size>0, customerId: customerSerial !== 'G' ? account?.customerId : undefined, orderNumber, updatedAt: new Date().toISOString() };
      if(expectedCoupon){
        const current=await database.collection('coupons').findOne({id:expectedCoupon.id,code:expectedCoupon.code,updatedAt:expectedCoupon.updatedAt,active:{$ne:false}},{session});
        if(!current||Boolean(current.singleUse)!==Boolean(expectedCoupon.singleUse))throw new Error('UNIQUE_COUPON_UNAVAILABLE');
        if(current.rewardTierId||current.rewardCustomerId||current.vipReward===true){const access=await database.collection('reward_restriction_settings').findOne({key:'active'},{session});if(access?.enabled===false)throw new Error('UNIQUE_COUPON_UNAVAILABLE');}
        if((current.rewardTierId||current.rewardCustomerId||current.vipReward===true)&&(!account||account.accountDeletion||account.rewardRestriction||current.rewardCustomerId!==account.customerId))throw new Error('UNIQUE_COUPON_UNAVAILABLE');
        const usageFilter={customerEmail:email,status:{$ne:'Cancelled'}};
        if(current.firstOrderOnly&&await database.collection('orders').findOne(usageFilter,{session}))throw Error('UNIQUE_COUPON_UNAVAILABLE');
        if(current.usageLimitPerCustomer&&await database.collection('orders').countDocuments({...usageFilter,couponCode:current.code},{session})>=Number(current.usageLimitPerCustomer))throw Error('UNIQUE_COUPON_UNAVAILABLE');
        // Write the coupon document even for regular codes so concurrent edits and orders serialize.
        const guard=await database.collection('coupons').updateOne({_id:current._id,updatedAt:expectedCoupon.updatedAt},{$inc:{orderRevision:1}},{session});
        if(guard.matchedCount!==1)throw new Error('UNIQUE_COUPON_UNAVAILABLE');
      }
      if(expectedCoupon?.singleUse){
        const claimed=await database.collection('coupons').updateOne(
          {id:expectedCoupon.id,code:expectedCoupon.code,updatedAt:expectedCoupon.updatedAt,singleUse:true,active:{$ne:false},redeemedAt:{$exists:false}},
          {$set:{redeemedAt:new Date().toISOString(),redeemedOrderId:order.id,redeemedOrderNumber:orderNumber,redeemedCustomerId:account?.customerId||'',redeemedCustomerEmail:email}},
          {session});
        if(claimed.matchedCount!==1)throw new Error('UNIQUE_COUPON_UNAVAILABLE');
      }
      await database.collection('orders').insertOne(savedOrder, { session });
    }));
  } catch (error) {
    if (error === unavailable) return false;
    throw error;
  }
  return savedOrder;
}

export async function mongoUpdateOrderStatus(orderId: string, status: string) {
  const database = await getMongoDb();
  if (!database) return null;

  const now = new Date().toISOString();
  await database.collection('orders').updateOne({ id: orderId }, { $set: { status, updatedAt: now } });

  return await database.collection('orders').findOne({ id: orderId });
}

// ---------------- STORE SETTINGS ----------------

export async function mongoGetSettings() {
  const database = await getMongoDb();
  if (!database) return null;

  const doc = await database.collection('settings').findOne({ key: 'store_settings' });
  return doc ? doc.data : null;
}

export async function mongoUpdateSettings(settings: any) {
  const database = await getMongoDb();
  if (!database) return null;

  const now = new Date().toISOString();
  await database.collection('settings').updateOne(
    { key: 'store_settings' },
    { $set: { key: 'store_settings', data: settings, updatedAt: now } },
    { upsert: true }
  );

  return settings;
}


export async function mongoGetCoupons() {
  const database = await getMongoDb();
  if (!database) return null;
  return await database.collection('coupons').find({}).sort({ createdAt: -1 }).toArray();
}

export async function mongoSaveCoupon(coupon: any) {
  const database = await getMongoDb();
  if (!database) return null;
  const now = new Date().toISOString();
  const doc: any = { ...coupon, code: String(coupon.code).trim().toUpperCase(), updatedAt: now, createdAt: coupon.createdAt || now };
  const update: any = { $set: doc };
  // MongoDB driver v7 rejects undefined BSON values by default. Also remove an
  // old usage limit when an owner edits a coupon and clears the field.
  if (doc.usageLimitPerCustomer === undefined) {
    delete doc.usageLimitPerCustomer;
    update.$set = doc;
    update.$unset = { usageLimitPerCustomer: '' };
  }
  if(!client)return null;
  let saved:any=null;
  await client.withSession(session=>session.withTransaction(async()=>{
    const collection=database.collection('coupons');
    const current=await collection.findOne({id:doc.id},{session});
    if(current){
      if(current.redeemedAt)throw new Error('COUPON_REDEEMED');
      if(current.singleUse&&(current.code!==doc.code||!doc.singleUse))throw new Error('COUPON_UNIQUE_LOCKED');
      if(doc.singleUse&&!current.singleUse){
        const used=await database.collection('orders').findOne({couponCode:{$in:[current.code,doc.code]}},{session});
        if(used)throw new Error('COUPON_ALREADY_USED');
      }
      saved=await collection.findOneAndUpdate({_id:current._id,redeemedAt:{$exists:false}},update,{session,returnDocument:'after'});
      if(!saved)throw new Error('COUPON_REDEEMED');
    }else{
      if(doc.singleUse&&await database.collection('orders').findOne({couponCode:doc.code},{session}))throw new Error('COUPON_ALREADY_USED');
      await collection.insertOne(doc,{session});saved=doc;
    }
  }));
  return saved;
}

export async function mongoSetCouponActive(id:string,active:boolean){
 const database=await getMongoDb();if(!database)return null;
 const result=await database.collection('coupons').findOneAndUpdate({id,redeemedAt:{$exists:false}},{$set:{active,updatedAt:new Date().toISOString()}},{returnDocument:'after'});
 return result||false;
}

export async function mongoDeleteCoupon(id: string) {
  const database = await getMongoDb();
  if (!database) return false;
  const result = await database.collection('coupons').deleteOne({id,redeemedAt:{$exists:false}});
  return result.deletedCount > 0;
}

export async function mongoUpdateUniqueCouponExpiries(edits:{id:string;expiresAt:string}[]){
 const database=await getMongoDb();if(!database||!client)return null;
 const locked=new Error('COUPON_EXPIRY_LOCKED');
 let updated:any[]=[];
 try{
  await client.withSession(session=>session.withTransaction(async()=>{
   const rows:any[]=[];
   for(const edit of edits){
    const row=await database.collection('coupons').findOneAndUpdate(
     {id:edit.id,singleUse:true,redeemedAt:{$exists:false},active:{$ne:false}},
     {$set:{expiresAt:edit.expiresAt,updatedAt:new Date().toISOString()}},
     {session,returnDocument:'after'});
    if(!row)throw locked;
    rows.push(row);
   }
   updated=rows;
  }));
 }catch(err){if(err===locked)return false;throw err;}
 return updated;
}

export async function mongoCreateUniqueCoupons(coupons:any[]){
  const database=await getMongoDb();if(!database||!client)return null;
  await database.collection('coupons').createIndex({code:1},{unique:true});
  await client.withSession(session=>session.withTransaction(async()=>{
    await database.collection('coupons').insertMany(coupons,{session,ordered:true});
  }));
  return coupons;
}

export async function mongoFindCoupon(code: string) {
  const database = await getMongoDb();
  if (!database) return null;
  return await database.collection('coupons').findOne({ code: String(code).trim().toUpperCase() });
}

export async function mongoCountCustomerCouponUses(code: string, email: string) {
  const database = await getMongoDb();
  if (!database) return null;
  return await database.collection('orders').countDocuments({ couponCode: String(code).trim().toUpperCase(), customerEmail: String(email).trim().toLowerCase(), status: { $ne: 'Cancelled' } });
}

export async function mongoHasCustomerOrder(email: string) {
  const database = await getMongoDb();
  if (!database) return null;
  return (await database.collection('orders').countDocuments({ customerEmail: String(email).trim().toLowerCase(), status: { $ne: 'Cancelled' } }, { limit: 1 })) > 0;
}

export async function mongoUpdateCustomerProfile(email: string, changes: { name?: string; firstName?:string;lastName?:string;alternativePhone?:string;birthDate?:string;address?: string; addresses?: string[]; savedDeliveryAddresses?: import('../shared/deliveryAddress.js').SavedDeliveryAddress[] }, append?: import('../shared/deliveryAddress.js').SavedDeliveryAddress) {
  const database = await getMongoDb();
  if (!database || !client) return null;
  let updated: any = null;
  await client.withSession(session => session.withTransaction(async () => {
    const filter = { email: email.trim().toLowerCase() };
    const patch = { ...changes, updatedAt: new Date().toISOString() };
    if (append) {
      const current = await database.collection('customers').findOne(filter, { session }) || await database.collection('Customerinfo').findOne(filter, { session });
      if (!current) return;
      const existing = normalizeDeliveryAddressBook(current.savedDeliveryAddresses || []) || [];
      if (!existing.some(a => JSON.stringify(a) === JSON.stringify(append))) {
        if (existing.length >= DELIVERY_ADDRESS_LIMIT) throw new Error('ADDRESS_BOOK_FULL');
        existing.push(append);
      }
      patch.savedDeliveryAddresses = existing;
    }
    const primary = await database.collection('customers').findOneAndUpdate(filter, { $set: patch }, { session, returnDocument: 'after' });
    const legacy = await database.collection('Customerinfo').findOneAndUpdate(filter, { $set: patch }, { session, returnDocument: 'after' });
    updated = sanitizeCustomer(primary || legacy);
  }));
  return updated;
}

export async function mongoManageCustomer(id:string,action:'delete'|'ban'|'unban',until:string|null,actor:string){
 if(action==='delete')return finalizeAccountDeletion(id,actor,false);
 const database=await getMongoDb();if(!database||!client)return null;
 let result:any=false;
 await client.withSession(session=>session.withTransaction(async()=>{
  const primary=database.collection('customers'),legacy=database.collection('Customerinfo');
  const account=await primary.findOne({id},{session})||await legacy.findOne({id},{session});
  if(!account)return;
  const filter={email:account.email,id:account.id};
  {
   const patch={bannedUntil:action==='unban'?'':until,sessionVersion:crypto.randomUUID(),updatedAt:new Date().toISOString()};
   await primary.updateMany(filter,{$set:patch},{session});await legacy.updateMany(filter,{$set:patch},{session});
   result=sanitizeCustomer({...account,...patch});
  }
  await database.collection('admin_audit').insertOne({action:'customer_'+action,targetId:id,actor,at:new Date().toISOString(),...(action==='ban'?{until}: {})},{session});
 }));
 return result;
}
export async function mongoCancelOrder(id:string,email:string|null,reason:string,actor:string,payout?:RefundPayout,expiredOnly=false){
 const database=await getMongoDb();if(!database||!client)return null;
 let result:any=false;
 await client.withSession(session=>session.withTransaction(async()=>{
  const orders=database.collection('orders');
  const order=await orders.findOne({id,...(email?await accountOrderFilter(database,email,session):{})},{session});
  if(!order||!canCancelOrder(order))return;
  if(expiredOnly&&(order.orderType==='Custom'||order.payment?.method!=='PREPAID'||order.payment?.paymentStatus!=='Awaiting Payment'||order.payment?.submittedAt||!order.payment?.expiresAt||Date.parse(order.payment.expiresAt)>Date.now()))return;
  if(email&&order.payment?.submittedAt&&order.payment?.paymentStatus==='Awaiting Payment')return;
  const at=new Date().toISOString();
  const paid=order.payment?.paymentStatus==='Verified',amount=refundTotal(order);
  if(paid&&(!Number.isFinite(amount)||amount<=0))throw Error('Verified payment amount requires reconciliation');
  const patch={status:'Cancelled',cancelledBy:expiredOnly?'system':email?'customer':'admin',cancelledAt:at,cancellationReason:reason,refundPending:paid,updatedAt:at,...(paid?{refundRequest:{kind:'pre_dispatch',reason:'Pre-dispatch cancellation',details:reason,status:'Refund Approved',requestedAt:at,updatedAt:at,reviewDueAt:refundDeadline(at),approvedAt:at,refundDueAt:refundDeadline(at),amount}}:{})};
  const payoutSummary=paid&&payout?await savePrivatePayout(database,order,payout,session):undefined;
  const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,courierShipment:{$exists:false},refundRequest:{$exists:false},delayedCancellation:{$exists:false},updatedAt:order.updatedAt},{$set:{...patch,...(payoutSummary?{refundPayout:payoutSummary}:{})},...orderMailAdd('cancelled')},{session,returnDocument:'after'});
  if(!updated)throw Error('Cancellation changed concurrently');
  // Only restore inventory for orders with recorded reservation evidence.
  if(order.stockReserved===true&&order.orderType!=='Custom'){
   for(const item of order.items||[]){
    const productId=item.bouquet?.id,quantity=item.quantity;
    if(!productId||!Number.isSafeInteger(quantity)||quantity<1)continue;
    const product=await database.collection('products').findOneAndUpdate({id:productId,stockLeft:{$type:'number'}},{$inc:{stockLeft:quantity}},{session,returnDocument:'after'});
    if(product)await database.collection('bouquets').updateOne({id:productId},{$set:{stockLeft:product.stockLeft}},{session});
   }
  }
  if(order.stockReserved===true)await orders.updateOne({_id:order._id},{$set:{stockReserved:false}},{session});
  await database.collection('admin_audit').insertOne({action:'order_cancel',targetId:id,actor,at},{session});
  result={...updated,stockReserved:false};
 }));
 return result;
}
export async function mongoDeleteSafeOrder(id:string,actor:string,testOnly=false){
 const database=await getMongoDb();if(!database||!client)return null;
 let result=false;
 await client.withSession(session=>session.withTransaction(async()=>{
  result=false;
  const orders=database.collection('orders'),order=await orders.findOne({id},{session});
  if(!canPermanentlyDeleteOrder(order,testOnly)||!order)return;
  const at=new Date().toISOString();
  const account=order.customerId?await database.collection('customers').findOne({customerId:order.customerId},{session}):null;
  if(account)await database.collection('customers').updateOne({_id:account._id},{$inc:{checkoutRevision:1,rewardRevision:1}},{session});
  const seq=orderSequenceKey(order.orderNumber);
  const counters=database.collection('order_counters');
  if(seq)await counters.updateOne({_id:seq.key as any},{$inc:{deleteRevision:1}},{upsert:true,session});
  // Preserve actual financial records privately; simulated orders leave only a minimal audit event.
  if(!testOnly&&(order.payment?.paidAt||order.payment?.paymentStatus==='Refunded'))await database.collection('deleted_orders_archive').insertOne({order,deletedAt:at,actor},{session});
  if(order.stockReserved===true&&order.orderType!=='Custom'&&!order.shippedAt&&!order.deliveredAt){
   for(const item of order.items||[]){
    const productId=item.bouquet?.id,quantity=item.quantity;
    if(!productId||!Number.isSafeInteger(quantity)||quantity<1)continue;
    const product=await database.collection('products').findOneAndUpdate({id:productId,stockLeft:{$type:'number'}},{$inc:{stockLeft:quantity}},{session,returnDocument:'after'});
    if(product)await database.collection('bouquets').updateOne({id:productId},{$set:{stockLeft:product.stockLeft}},{session});
   }
  }
  await orders.deleteOne({_id:order._id},{session});
  await database.collection('coupons').updateMany({redeemedOrderId:order.id},{$unset:{redeemedAt:'',redeemedOrderId:'',redeemedOrderNumber:'',redeemedCustomerId:'',redeemedCustomerEmail:''},$inc:{orderRevision:1}},{session});
  await database.collection('refund_payouts').deleteMany({orderKey:String(order._id)},{session});
  await database.collection('refund_evidence').deleteMany({orderId:order.id},{session});
  if(seq){
   const remaining=await orders.find({orderNumber:{$regex:seq.pattern}},{session,projection:{orderNumber:1}}).toArray();
   await counters.updateOne({_id:seq.key as any},{$set:{count:highestOrderSequence(remaining.map(o=>({orderNumber:o.orderNumber})))}},{session});
  }
  if(account&&account.rewardVersionId&&Array.isArray(account.earnedRewards)){
   const program=await database.collection('reward_program').findOne({key:'active'},{session});
   const version=program?.versions?.find((v:any)=>v.id===account.rewardVersionId);
   if(version){
    const remaining=await orders.find({customerId:account.customerId},{session}).toArray();
    const earned=account.earnedRewards.filter((id:string)=>{const tier=version.tiers?.find((t:any)=>t.id===id);return tier&&(qualifyingOrders(remaining,tier.minimum).length>=tier.orders||remaining.some(o=>o.status!=='Cancelled'&&o.rewardGift?.tierId===id));});
    await database.collection('customers').updateOne({_id:account._id},earned.length?{$set:{earnedRewards:earned}}:{$set:{earnedRewards:[]},$unset:{rewardVersionId:''}},{session});
   }
  }
  await database.collection('admin_audit').insertOne({action:'order_delete',targetId:id,actor,at,testOnly},{session});
  result=true;
 }));
 return result;
}

export async function mongoRefundWithPayout(email:string,id:string,payout:RefundPayout,mode:'claim'|'update'|'delay',reason='',details=''){
 const database=await getMongoDb();if(!database||!client)throw Error('Database unavailable');
 let result:any=null;
 await client.withSession(session=>session.withTransaction(async()=>{
  result=null;
  const orders=database.collection('orders'),order=await orders.findOne({id,...await accountOrderFilter(database,email,session)},{session});
  if(!order)return;
  if(mode==='claim'&&!canRequestRefund(order))return;
  if(mode==='delay'&&!canRequestDelayedCancellation(order))return;
  if(mode==='update'&&!payoutEditable(order))return;
  const now=new Date().toISOString(),summary=await savePrivatePayout(database,order,payout,session);
  const fields:any={refundPayout:summary,updatedAt:now};
  if(mode==='claim'){fields.refundRequest={reason,details,status:'Refund Requested',requestedAt:now,reviewDueAt:refundDeadline(now)};fields.refundPending=true;}
  if(mode==='delay')fields.delayedCancellation={status:'Cancellation Requested',requestedAt:now,reviewDueAt:refundDeadline(now),shippedAt:new Date(dispatchTime(order)!).toISOString(),reason};
  result=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt},{$set:fields},{session,returnDocument:'after'});
  if(!result)throw Error('Order changed');
 }));
 return result;
}
