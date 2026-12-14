// Only known synthetic test identities with their known test-only password qualify.
// Dry-run by default. No application deletion endpoint is exposed.
import 'dotenv/config';
import dns from 'node:dns/promises';
import bcrypt from 'bcryptjs';
import pg from 'pg';
const shouldDelete=process.argv.includes('--delete');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const url=new URL(process.env.DATABASE_URL),hostname=url.hostname;
for(const k of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(k);
try{await dns.lookup(hostname)}catch(e){
  if(process.env.NEON_DOH_FALLBACK!=='1')throw e;
  const response=await fetch('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(hostname)+'&type=A',{headers:{accept:'application/dns-json'},signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Secure DNS lookup failed');
  const result=await response.json(),ip=result.Answer?.find(x=>x.type===1)?.data;
  if(!ip||!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip))throw Error('No IPv4 address');
  url.hostname=ip;
}
const pool=new pg.Pool({connectionString:url.toString(),ssl:{rejectUnauthorized:true,servername:hostname,...(process.env.DATABASE_CA?{ca:process.env.DATABASE_CA.replace(/\\n/g,'\n')}:{})},connectionTimeoutMillis:15000});
const passwordFor=email=>/^qa-\d{13}-(?:chromium|webkit)-(?:desktop|mobile)@example\.test$/.test(email)?'test-only-password-123':/^[ab]-\d{13}-[a-z0-9]+@example\.test$/.test(email)?'synthetic-test-password':email==='preview-dec14-2026@example.test'?'synthetic-preview-password':null;
const c=await pool.connect();
try{
 await c.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
 const candidates=await c.query("SELECT id,email,password_hash FROM users WHERE email LIKE '%@example.test' FOR UPDATE");
 const ids=[];
 for(const row of candidates.rows){const password=passwordFor(row.email);if(password&&await bcrypt.compare(password,row.password_hash))ids.push(row.id)}
 if(!ids.length){await c.query('ROLLBACK');console.log('No matching verified synthetic test accounts.');}
 else{
  const check=await c.query(`SELECT EXISTS(SELECT 1 FROM vehicles v JOIN drivers d ON d.id=v.driver_id WHERE d.user_id=ANY($1::bigint[]) AND v.user_id<>d.user_id) OR EXISTS(SELECT 1 FROM assignments a JOIN vehicles v ON v.id=a.vehicle_id WHERE v.user_id=ANY($1::bigint[]) AND a.user_id<>v.user_id) OR EXISTS(SELECT 1 FROM assignments a JOIN orders o ON o.id=a.order_id WHERE o.user_id=ANY($1::bigint[]) AND a.user_id<>o.user_id) OR EXISTS(SELECT 1 FROM delivery_history h JOIN orders o ON o.id=h.order_id WHERE o.user_id=ANY($1::bigint[]) AND h.user_id<>o.user_id) AS unsafe`,[ids]);
  if(check.rows[0].unsafe)throw Error('Cross-account references detected; cleanup stopped without deleting anything.');
  const counts={};for(const table of ['delivery_history','assignments','orders','vehicles','drivers']){const q=shouldDelete?await c.query(`DELETE FROM ${table} WHERE user_id=ANY($1::bigint[])`,[ids]):await c.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id=ANY($1::bigint[])`,[ids]);counts[table]=shouldDelete?q.rowCount:q.rows[0].n}
  if(shouldDelete){const q=await c.query('DELETE FROM users WHERE id=ANY($1::bigint[])',[ids]);counts.users=q.rowCount;await c.query('COMMIT')}else{counts.users=ids.length;await c.query('ROLLBACK')}
  console.log(shouldDelete?'Deleted verified synthetic records:':'Dry-run verified synthetic records:',JSON.stringify(counts));
 }
}catch(e){await c.query('ROLLBACK');throw e}finally{c.release();await pool.end()}
