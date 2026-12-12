import {sql} from './_lib.mjs';
export const config={schedule:'0 21 * * *'};
const DAYS=+process.env.KEEP_DAYS||30;
export default async()=>{
  const db=sql();
  try{
    const a=await db`DELETE FROM articles WHERE published_at < now() - make_interval(days => ${DAYS}) RETURNING id`;
    const l=await db`DELETE FROM feed_log WHERE at < now() - interval '14 days' RETURNING id`;
    await db`INSERT INTO feed_log(level,source_id,message) VALUES('cleanup',null,${`deleted ${a.length} articles, ${l.length} log rows`})`;
    return new Response(`deleted ${a.length}`);
  }catch(e){
    await db`INSERT INTO feed_log(level,source_id,message) VALUES('error','cleanup',${String(e.message).slice(0,500)})`;
    return new Response('error',{status:500});
  }
};
