import {neon} from '@neondatabase/serverless';
import cfg from '../../sources.json' with {type:'json'};
export const CATS=['tamilnadu','politics','education','economy','business','technology','science','environment','india','world','sports','cinema'];
export const sql=()=>{const u=process.env.DATABASE_URL||process.env.NETLIFY_DATABASE_URL;if(!u)throw new Error('DATABASE_URL not set');return neon(u)};
export const sources=()=>cfg.sources.filter(s=>s.enabled);
export const keywords=cfg.tnKeywords;
export function allowedUrl(u,domains){try{const x=new URL(u);if(!['https:','http:'].includes(x.protocol))return null;
 const h=x.hostname.toLowerCase();return domains.some(d=>h===d||h.endsWith('.'+d))?x.href:null}catch{return null}}
export const titleKey=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,160);
