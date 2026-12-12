import {sql,sources,keywords,allowedUrl,titleKey,CATS} from './_lib.mjs';
export const config={schedule:'*/30 * * * *'};
const KEY=process.env.GEMINI_API_KEY, MODEL=process.env.GEMINI_MODEL||'gemini-2.5-flash';
const MAX=+process.env.MAX_PER_RUN||4, CALLS=+process.env.MAX_AI_CALLS||4, REFRESH=+process.env.REFRESH_MINUTES||60;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tag=(x,t)=>{const m=x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`,'i'));return m?m[1].replace(/<!\[CDATA\[|\]\]>/g,'').trim():''};
const strip=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const SYS=`You write for NEROLI, a neutral Tamil news service. Input JSON: publisher, title, text (feed excerpt only).
Rules: use ONLY facts in the input; never invent quotes, numbers, names or context; neutral non-sensational tone; mark allegations as allegations ("குற்றம்சாட்டப்படுகிறது") and uncertainty clearly; natural grammatical Tamil.
Category: choose the most specific topic (politics, education, economy, business, technology, science, environment, india, world, sports, cinema). Use tamilnadu only when no other topic fits.
Reply with JSON only: {"ok":boolean,"tamil_nadu":boolean,"category":one of ${CATS.join('|')},"headline_ta":string,"summary_ta":string of about 60 Tamil words}.
If the text is too thin to summarise reliably, return {"ok":false}.`;
async function summarise(a){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{method:'POST',headers:{'x-goog-api-key':KEY,'content-type':'application/json'},
    body:JSON.stringify({systemInstruction:{parts:[{text:SYS}]},contents:[{role:'user',parts:[{text:JSON.stringify({publisher:a.publisher,title:a.title,text:a.text})}]}],generationConfig:{responseMimeType:'application/json',temperature:0.2}})});
  if(r.status===429){const e=new Error('AI HTTP 429');e.quota=true;throw e}
  if(!r.ok)throw new Error('AI HTTP '+r.status);
  const t=(await r.json()).candidates?.[0]?.content?.parts?.[0]?.text||'';
  const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
  if(!j.ok||!j.tamil_nadu&&a.tnOnly)return null;
  const words=(j.summary_ta||'').trim().split(/\s+/).length;
  if(!CATS.includes(j.category)||!j.headline_ta||words<30||words>100||/https?:\/\//.test(j.summary_ta))return null;
  return j;
}
export default async()=>{
  const t0=Date.now();
  const db=sql();const log=(level,source_id,message)=>db`INSERT INTO feed_log(level,source_id,message) VALUES(${level},${source_id},${String(message).slice(0,500)})`;
  if(!KEY){await log('error',null,'GEMINI_API_KEY missing; ingestion skipped');return new Response('no key',{status:500})}
  const last=await db`SELECT at FROM feed_log WHERE level='run' ORDER BY at DESC LIMIT 1`;
  if(last[0]&&Date.now()-new Date(last[0].at)<REFRESH*60000-120000)return new Response('too soon');
  await log('run',null,'started');
  let done=0,calls=0,stop=false;
  for(const s of [...sources()].sort(()=>Math.random()-.5)){
    if(stop)break;
    try{
      const res=await fetch(s.feed,{headers:{'User-Agent':'NEROLI-Aggregator/1.0 (+feed reader)'},signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw new Error('feed HTTP '+res.status);
      const items=[...(await res.text()).matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(m=>m[0]);
      for(const it of items){
        if(done>=MAX||calls>=CALLS||Date.now()-t0>20000){stop=true;break}
        const title=strip(tag(it,'title')),text=strip(tag(it,'description')),url=allowedUrl(tag(it,'link'),s.domains),pub=new Date(tag(it,'pubDate'));
        const age=Date.now()-pub;
        if(!title||!url||isNaN(pub)||age<-3.6e6||age>7*864e5||text.length<80)continue;
        const key=titleKey(title);const im=(it.match(/<(?:media:thumbnail|media:content|enclosure)[^>]*?url="(https:\/\/[^"]+)"/i)||[])[1]||null;
        if((await db`SELECT 1 FROM articles WHERE url=${url} OR title_key=${key} LIMIT 1`).length)continue;
        if(s.tnOnly&&!keywords.some(k=>(title+' '+text).toLowerCase().includes(k)))continue;
        if((await db`SELECT 1 FROM feed_log WHERE level='skip' AND message=${url} LIMIT 1`).length)continue;
        try{
          if(calls>0)await sleep(1500);
          calls++;
          const j=await summarise({publisher:s.name,title,text,tnOnly:s.tnOnly});
          if(!j){await log('skip',s.id,url);continue}
          await db`INSERT INTO articles(url,title_key,title_orig,publisher,source_id,source_type,category,headline_ta,summary_ta,published_at,image_url)
            VALUES(${url},${key},${title},${s.name},${s.id},${s.type},${j.category},${j.headline_ta.trim()},${j.summary_ta.trim()},${pub.toISOString()},${im}) ON CONFLICT DO NOTHING`;
          done++;
        }catch(e){await log('error',s.id,'item: '+e.message);if(e.quota){stop=true;break}}
      }
    }catch(e){await log('error',s.id,'feed: '+e.message)}
  }
  await log('info',null,`published ${done}, AI calls ${calls}`);
  return new Response(`published ${done}`);
};
