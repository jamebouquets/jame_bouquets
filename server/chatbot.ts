
import type {Express,Request,Response,NextFunction} from 'express';
import {randomUUID} from 'node:crypto';
import {getMongoDb} from './mongodb.js';
import {defaultChat,validateChat,publicChat,resolvePath,statuses} from '../shared/chatbot.js';
type Middleware=(req:Request,res:Response,next:NextFunction)=>unknown;
export function registerChatbot(app:Express,owner:Middleware,client:Middleware,customer:(req:Request)=>Promise<{email?:string}|null>){
 const run=(handler:(req:Request,res:Response)=>Promise<unknown>)=>async(req:Request,res:Response)=>{try{res.set('Cache-Control','no-store');await handler(req,res);}catch{res.status(503).json({error:'Chatbot temporarily unavailable. Please try again.'});}};
 async function config(db:NonNullable<Awaited<ReturnType<typeof getMongoDb>>>){const doc=await db.collection('chatbot_config').findOne({key:'active'});return doc?.config?validateChat(doc.config):defaultChat;}
 app.get('/api/chatbot',run(async(_req,res)=>{const db=await getMongoDb();if(!db)return res.sendStatus(503);return res.json(publicChat(await config(db)));}));
 app.get('/api/admin/chatbot',owner,run(async(_req,res)=>{const db=await getMongoDb();if(!db)return res.sendStatus(503);return res.json(await config(db));}));
 app.put('/api/admin/chatbot',owner,client,run(async(req,res)=>{let c;try{c=validateChat(req.body);}catch{return res.status(400).json({error:'Check topic labels, duplicate IDs, settings and limits.'});}const db=await getMongoDb();if(!db)return res.sendStatus(503);await db.collection('chatbot_config').updateOne({key:'active'},{$set:{config:c}},{upsert:true});return res.json(c);}));
 app.post('/api/chatbot/complaints',client,run(async(req,res)=>{
 const auth=await customer(req);if(!auth?.email)return res.status(401).json({error:'Please sign in to submit a complaint.'});
 const message=req.body?.message,ids=req.body?.path;
 if(typeof message!=='string'||message.trim().length<5||message.length>2000||!Array.isArray(ids)||ids.length>20||ids.some((id:unknown)=>typeof id!=='string'))return res.status(400).json({error:'Enter a complaint between 5 and 2000 characters.'});
 const db=await getMongoDb();if(!db)return res.sendStatus(503);
 const account=await db.collection('customers').findOne({email:auth.email});if(!account||!account.id)return res.sendStatus(401);
 const c=await config(db);if(!c.enabled)return res.status(409).json({error:'Chatbot is offline.'});
 let path;try{path=resolvePath(c.topics,ids).map(n=>n.label);}catch{return res.status(409).json({error:'Topics changed. Please reopen the chatbot.'});}
 const now=new Date();const windowStart=new Date(now.getTime()-3600000);
 const complaints=db.collection('chatbot_complaints');
 if(await complaints.countDocuments({customerRef:account.id,createdAt:{$gte:windowStart}},{limit:5})>=5)return res.status(429).json({error:'Too many complaints. Please try again later.'});
 const reference='JB-C-'+randomUUID().slice(0,12).toUpperCase();
 await complaints.insertOne({reference,customerRef:account.id,customerId:String(account.customerId||account.id),customerName:String(account.name||''),path,message:message.trim(),status:'Pending',createdAt:now,updatedAt:now});
 return res.status(201).json({reference});
 }));
 app.get('/api/chatbot/complaints',run(async(req,res)=>{const auth=await customer(req);if(!auth?.email)return res.sendStatus(401);const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await db.collection('customers').findOne({email:auth.email});if(!account?.id)return res.sendStatus(401);return res.json(await db.collection('chatbot_complaints').find({customerRef:account.id},{projection:{_id:0,reference:1,path:1,message:1,status:1,reply:1,createdAt:1}}).sort({createdAt:-1}).limit(100).toArray());}));
 app.get('/api/admin/chatbot/complaints',owner,run(async(req,res)=>{const db=await getMongoDb();if(!db)return res.sendStatus(503);const page=Math.max(0,Math.min(1000,Number(req.query.page)||0));const rows=db.collection('chatbot_complaints');return res.json({items:await rows.find({},{projection:{_id:0}}).sort({createdAt:-1}).skip(Math.floor(page)*50).limit(50).toArray(),pending:await rows.countDocuments({status:'Pending'})});}));
 app.patch('/api/admin/chatbot/complaints/:reference',owner,client,run(async(req,res)=>{const {status,reply}=req.body||{};if(!statuses.includes(status)||typeof reply!=='string'||reply.length>3000)return res.sendStatus(400);const db=await getMongoDb();if(!db)return res.sendStatus(503);const result=await db.collection('chatbot_complaints').updateOne({reference:req.params.reference},{$set:{status,reply:reply.trim(),updatedAt:new Date()}});return result.matchedCount?res.json({success:true}):res.sendStatus(404);}));
}
