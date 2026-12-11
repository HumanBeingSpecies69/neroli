import {sql,CATS} from './_lib.mjs';
const hits=new Map();
const limited=ip=>{const n=Date.now(),a=(hits.get(ip)||[]).filter(t=>n-t<6e4);a.push(n);hits.set(ip,a);return a.length>60};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=60'}});
export default async(req,ctx)=>{
  if(req.method!=='GET')return json({error:'method'},405);
  if(limited(ctx.ip||'x'))return json({error:'rate limit'},429);
  const u=new URL(req.url),p=u.pathname.replace(/^\/(api|\.netlify\/functions\/api)\/?/,''),db=sql();
  try{
    if(p==='health'){const [c]=await db`SELECT count(*)::int n FROM articles WHERE status='published'`;
      const [r]=await db`SELECT at FROM feed_log WHERE level='run' ORDER BY at DESC LIMIT 1`;
      const e=await db`SELECT at,source_id,message FROM feed_log WHERE level='error' ORDER BY at DESC LIMIT 5`;
      return json({articles:c.n,lastRun:r?.at||null,recentErrors:e})}
    if(p==='article'){const id=parseInt(u.searchParams.get('id'),10);if(!id)return json({error:'id'},400);
      const [a]=await db`SELECT id,url,publisher,source_type,category,headline_ta,summary_ta,published_at,created_at,updated_at,ai_generated,featured,breaking,correction,image_url,status FROM articles WHERE id=${id}`;
      return a?json(a):json({error:'not found'},404)}
    const cat=u.searchParams.get('category'),q=(u.searchParams.get('q')||'').slice(0,80),limit=Math.min(+u.searchParams.get('limit')||20,50);
    const c=CATS.includes(cat)?cat:null,like=q?`%${q.replace(/[%_\\]/g,'\\$&')}%`:null;
    const rows=await db`SELECT id,url,publisher,source_type,category,headline_ta,summary_ta,published_at,created_at,updated_at,ai_generated,featured,breaking,correction,image_url FROM articles WHERE status='published' AND (${c}::text IS NULL OR category=${c}) AND (${like}::text IS NULL OR headline_ta ILIKE ${like} OR summary_ta ILIKE ${like}) ORDER BY published_at DESC LIMIT ${limit}`;
    return json({articles:rows})
  }catch(e){console.error(e);return json({error:'server error'},500)}
};
