import {neon} from '@neondatabase/serverless';import {readFileSync} from 'node:fs';
const url=process.env.DATABASE_URL||process.env.NETLIFY_DATABASE_URL;
if(!url){console.error('Set DATABASE_URL');process.exit(1)}
const sql=neon(url);
for(const s of readFileSync('schema.sql','utf8').split(/;\s*\n/).map(x=>x.trim()).filter(Boolean)) await sql.query(s);
console.log('Schema applied.');
