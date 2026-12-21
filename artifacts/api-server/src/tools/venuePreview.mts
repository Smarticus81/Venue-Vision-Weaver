// One-off private gallery re-export. Only the existing photo links are read.
// No database connection or API server. Email, billing and customer workflows never run.
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {buildGalleryReel} from '../lib/cinematicReel.ts';
import {planGalleryScenes} from '../lib/scenePlan.ts';
import {assertGalleryFrameQuality,GalleryQualityError} from '../lib/galleryQuality.ts';
import {assertReferenceImagesValid} from '../lib/referenceImage.ts';
import {VIDEO_MODEL, REVIEW_MODEL, sendReview,reviewBody} from '../lib/geminiInteractions.ts';
import {createRequire} from "node:module";

const local=process.env.LOCAL_INPUT;
const settings={direction:"sweeping" as const};
const meta:any={phase:"start",shots:[],checks:[],version:'a09145a'};
const env=process.env;
let put:(key:string,buf:Buffer,type:string)=>Promise<void>;
const progress=async(phase:string)=>{meta.phase=phase;await put('account-check.json',Buffer.from(JSON.stringify(meta)),'application/json')};
async function main(){
 if(local){
   await mkdir(local+'/out',{recursive:true});
   put=async (key,buf)=>writeFile(local+'/out/'+key,buf,{mode:0o600});
 } else{
   if(!env.PREVIEW_BUCKET || !env.GALLERY_SOURCE || !env.GOOGLE_AI_API_KEY) return;
   const {S3Client,PutObjectCommand,HeadObjectCommand}=createRequire('/app/isolated/package.json')('@aws-sdk/client-s3');
   const s3=new S3Client({region:env.PREVIEW_REGION||'auto',endpoint:env.PREVIEW_ENDPOINT,forcePathStyle:false,
     requestChecksumCalculation:'WHEN_REQUIRED',credentials:{accessKeyId:env.PREVIEW_ACCESS!,secretAccessKey:env.PREVIEW_SECRET!}});
   const Bucket=env.PREVIEW_BUCKET;
   put=async(Key,Body,ContentType)=>{await s3.send(new PutObjectCommand({Bucket,Key,Body,ContentType,CacheControl:'private, no-store'}));};
   try{await s3.send(new HeadObjectCommand({Bucket,Key:'account-check.json'}));return;}catch(e:any){if(e?.$metadata?.httpStatusCode!==404)throw e;}
 }
 if(!local){
   const key=env.GOOGLE_AI_API_KEY!;
   const base="https://generativelanguage.googleapis.com/v1beta";
   const configured=env.GEMINI_QUALITY_MODEL?.trim()||REVIEW_MODEL;
   if(!/^gemini-[a-z0-9.-]{2,60}$/.test(configured))throw Error('review model');
   meta.reviewModel=configured;
   meta.available={};
   for(const model of new Set([configured,REVIEW_MODEL,VIDEO_MODEL])){
     const r=await fetch(base+'/models/'+model,{headers:{"x-goog-api-key":key},redirect:"error",signal:AbortSignal.timeout(12000)});
     meta.available[model]=r.status;
     await r.body?.cancel();
   }
   const prompt=reviewBody(configured,[{text:'Return only a short JSON object with the key ready set to true.'}]);
   const response=await sendReview(base,configured,key,prompt,AbortSignal.timeout(45000));
   meta.testStatus=response.status;
   if(!response.ok){
     const {error}=await response.json().catch(()=>({error:null}));
     const msg=String(error?.message||'').replaceAll(key,"[omitted]").replace(/https?:[^ ]+|[A-Za-z0-9_+.-]+@[A-Za-z0-9.-]+|[A-Za-z0-9_-]{24,}|[0-9]{5,}/g,"[omitted]");
     meta.problem={status:error?.status,reason:msg.slice(0,340)};
     await progress('review-access-blocked');
     return;
   }
   await response.body?.cancel();
 }
 await progress('inputs');
 const src=local?null:JSON.parse(env.GALLERY_SOURCE!);
 const get=async(relative:string)=>{
   const url=new URL('https://www.dreemer.co/api/'+relative);
   if(url.origin!=='https://www.dreemer.co') throw Error('origin');
   const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(45000)});
   if(!res.ok)throw Error('download HTTP '+res.status);
   return Buffer.from(await res.arrayBuffer());
 };
 const venue=local?null:JSON.parse((await get('venues/khp')).toString('utf8'));
 const venuePhotos=[
   [10,'exterior',[87,608,1145,755]],[28,'ceremony'],[30,'reception'],[9,'detail',[87,233,1145,755]],[8,'natural_light',[88,1078,1140,665]]
 ] as const;
 const venueReferences=await Promise.all(venuePhotos.map(async([id,coverage,crop])=>{
  const raw=local?await readFile(local+'/stored/'+id+'.jpg'):await get('storage'+venue.media.find((m:any)=>m.id===id).objectKey+'?venueSlug=khp');
  let image=sharp(raw).rotate();
  // Frame the photos inside the uploaded browser screenshots. Do not reconstruct or retouch any architecture.
  if(crop)image=image.extract({left:crop[0],top:crop[1],width:crop[2],height:crop[3]});
  return {buffer:await image.jpeg({quality:96}).toBuffer(),mimeType:'image/jpeg',coverage};
 }));
 const slides=await Promise.all([1,2,3,4].map(async id=>{
   const raw=local?await readFile(local+'/demo65/'+id+'.jpg'):await get('storage'+src.keys[id-1]+'?shareToken='+encodeURIComponent(src.token));
   let image=sharp(raw).rotate();
   if(id===2||id===3)image=image.resize(2304,1296,{fit:'cover',position:id===2?'north':'centre'});
   return image.jpeg({quality:96}).toBuffer();
 }));
 const coupleReferences=[slides[0],slides[3]].map(buffer=>({buffer,mimeType:'image/jpeg'}));
 await assertReferenceImagesValid(coupleReferences,venueReferences);
 const scenes=planGalleryScenes(true);
 const indexes=[[],[3,2,0,1],[1,3,4,2],[]];
 const passed=[false,false,false,false];
 const signal=AbortSignal.timeout(750000);
 // Log status codes only. Never log URLs, keys, inputs or provider response bodies.
 const fetchOriginal=globalThis.fetch;
 globalThis.fetch=async (url,opts)=>{
   const r=await fetchOriginal(url,opts);
   if(String(url).startsWith('https://generativelanguage.googleapis.com/')){
    const body=typeof opts?.body==='string'?JSON.parse(opts.body):{};
    (meta.api??=[]).push({model:body.model,status:r.status});
   }
   return r;
 };
 const check=async(params:Parameters<typeof assertGalleryFrameQuality>[0])=>{
   try{
     const report=await assertGalleryFrameQuality(params);
     meta.checks.push({scene:params.scene.id,frames:params.motionFrames?.length||1,pass:!!report?.pass});
     return report;
   } catch(err:any) {
     const report=err instanceof GalleryQualityError?err.report:undefined;
     meta.checks.push({scene:params.scene.id,frames:params.motionFrames?.length||1,pass:false,error:err.constructor.name,
       code:err.message?.match(/(?:HTTP |failed \()([0-9]{3})/)?.[1],report:report?{...report,reasons:undefined}:undefined});
     throw err;
   }
 };
 if(!local){
   for(const index of [2,1]){
     await progress('checking-'+scenes[index]!.id);
     try{
      const report=await check({sessionId:-1,scene:scenes[index]!,signal,generated:{buffer:slides[index]!,mimeType:'image/jpeg'},coupleReferences,venueReferences:indexes[index]!.map(i=>venueReferences[i]!)});
      passed[index]=!!report?.pass;
     }catch(err){if(!(err instanceof GalleryQualityError))break;}
   }
 }
 await progress('render');
 const output=await buildGalleryReel(slides,'Knotting Hill Place',signal,{
   sessionId:-1,consent:!local,passed,settings,styleId:'cinematic-editorial',venueReferenceIndexes:indexes,
   venueReferences,coupleReferences,judgeFrame:check
 });
 meta.model=output.model;meta.shots=output.shots;
 meta.path=output.model===VIDEO_MODEL?'motion.mp4':'photo-reel.mp4';
 await put(meta.path,output.reel,'video/mp4');
 await progress('complete');
}
main().catch(async e=>{
  meta.error={class:e.constructor.name,status:e.$metadata?.httpStatusCode,step:meta.phase,code:e.message?.match(/HTTP (\d{3})/)?.[1]};
  if(local)console.error(e);
  if(put)await progress('failed').catch(()=>{});
  process.exitCode=1;
});
