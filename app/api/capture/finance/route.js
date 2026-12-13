import {checkOrigin,json,failure,AppError} from '../../../../lib/server/auth';
import {captureCategories,captureTransaction} from '../../../../lib/server/captureFinance';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request){
 try{checkOrigin(request);return json(await captureCategories(request));}catch(error){return failure(error);}
}
export async function POST(request){
 try{
  checkOrigin(request);
  const raw=await request.text();
  if(raw.length>65000)throw new AppError('Lançamento muito grande.',413);
  return json(await captureTransaction(request,JSON.parse(raw)));
 }catch(error){return failure(error);}
}
