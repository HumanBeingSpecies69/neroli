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
  const words=(j.summary_ta||'').trim().split(/\s+/).
