import { createClient } from '@supabase/supabase-js';

export default defineEventHandler(async (event) => {
  const config=useRuntimeConfig();
  if(!config.supabaseServiceRoleKey||!config.paystackSecretKey||!config.public.supabase.url||!config.public.supabase.anonKey){
    throw createError({statusCode:503,statusMessage:'Refund service is not configured.'});
  }
  const token=(getHeader(event,'authorization')||'').match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token) throw createError({statusCode:401,statusMessage:'Authentication required.'});
  const body=await readBody<{orderId:string;amount:number;reason:string}>(event);
  if(!body||typeof body.orderId!=='string'||!Number.isFinite(body.amount)||body.amount<=0||typeof body.reason!=='string'){
    throw createError({statusCode:400,statusMessage:'Order, valid refund amount, and reason are required.'});
  }
  const userClient=createClient(config.public.supabase.url,config.public.supabase.anonKey,{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{headers:{Authorization:'Bearer '+token}},
  });
  const {data:userData,error:userError}=await userClient.auth.getUser(token);
  if(userError||!userData.user) throw createError({statusCode:401,statusMessage:'Invalid session.'});
  const {data:permissions,error:permissionError}=await userClient.rpc('get_my_admin_permissions');
  if(permissionError||!Array.isArray(permissions)||!permissions.includes('finance.write')){
    throw createError({statusCode:403,statusMessage:'Finance write permission required.'});
  }
  const admin=createClient(config.public.supabase.url,config.supabaseServiceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:payment,error:paymentError}=await admin.from('payments').select('provider_reference,amount,currency,status,order_id').eq('order_id',body.orderId).eq('provider','paystack').maybeSingle();
  if(paymentError||!payment||payment.status!=='success') throw createError({statusCode:409,statusMessage:'Successful Paystack payment not found for this order.'});
  const requestKey=getHeader(event,'idempotency-key')||'';
  if(!/^[0-9a-f-]{36}$/i.test(requestKey)) throw createError({statusCode:400,statusMessage:'A valid idempotency key is required.'});
  const refundRef='gdrf_'+requestKey.replace(/-/g,'');
  const {data:existing}=await admin.from('marketplace_refunds').select('id,status,provider_reference,amount,currency').eq('provider_reference',refundRef).maybeSingle();
  if(existing) return {refundId:existing.id,reference:existing.provider_reference,status:existing.status,amount:existing.amount,currency:existing.currency,reused:true};
  const {data:refund,error:recordError}=await userClient.rpc('admin_create_refund_record',{p_order_id:body.orderId,p_amount:body.amount,p_reason:body.reason.trim().slice(0,1000),p_reference:refundRef});
  if(recordError||!refund) throw createError({statusCode:409,statusMessage:recordError?.message||'Could not reserve refund record.'});
  const providerResponse=await fetch('https://api.paystack.co/refund',{
    method:'POST',headers:{Authorization:'Bearer '+config.paystackSecretKey,'Content-Type':'application/json'},
    body:JSON.stringify({transaction:payment.provider_reference,amount:Math.round(body.amount*100),reason:body.reason.trim().slice(0,1000),reference:refundRef}),
  });
  const result=await providerResponse.json().catch(()=>null);
  if(!providerResponse.ok||!result?.status){
    await admin.rpc('admin_update_refund_provider_status',{p_reference:refundRef,p_status:'failed',p_provider_status:'failed',p_provider_response:result||{http_status:providerResponse.status}});
    throw createError({statusCode:502,statusMessage:result?.message||'Paystack refund request failed. The refund record is retained for audit.'});
  }
  const providerStatus=String(result.data?.status||'pending').replace('-','_');
  const allowed=['pending','processing','needs_attention','failed','processed'];
  const mapped=allowed.includes(providerStatus)?providerStatus:'pending';
  const {error:updateError}=await admin.rpc('admin_update_refund_provider_status',{p_reference:refundRef,p_status:mapped,p_provider_refund_id:result.data?.id?String(result.data.id):null,p_provider_status:String(result.data?.status||mapped),p_provider_response:result.data||{}});
  if(updateError) throw createError({statusCode:500,statusMessage:'Refund was submitted to Paystack but status recording failed. Reconcile by refund reference.'});
  return {refundId:refund.id,reference:refundRef,status:mapped,amount:body.amount,currency:payment.currency};
});
