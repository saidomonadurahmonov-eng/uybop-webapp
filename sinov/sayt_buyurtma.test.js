const fs=require('fs'), vm=require('vm');
// Ishga tushirish: node sinov/sayt_buyurtma.test.js   (index.html dagi skriptni soxta sahifada sinaydi)
const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const els={};
function fakeEl(id){
  const base={id, innerHTML:'', textContent:'', value:'', style:{}, disabled:false, classList:{add(){},remove(){},toggle(){},contains(){return false}},
    addEventListener(){}, appendChild(){}, querySelector(){return fakeEl('q')}, querySelectorAll(){return []}, setAttribute(){}, focus(){}, scrollTo(){}};
  return base;
}
const document={getElementById:id=>els[id]||(els[id]=fakeEl(id)), querySelector:()=>fakeEl('q'), querySelectorAll:()=>[], addEventListener(){}, createElement:()=>fakeEl('c'), body:fakeEl('body'), documentElement:fakeEl('html')};
const calls=[];
let respond = (url,opts)=>({ok:false,status:404,json:async()=>({})});
const ctx={document, console, setTimeout, clearTimeout, setInterval:()=>0, AbortController, Intl, URLSearchParams, JSON, Math, Date, Promise, Object, Array, String, Number, Set, Map,
  localStorage:{_s:{},getItem(k){return this._s[k]??null},setItem(k,v){this._s[k]=String(v)},removeItem(k){delete this._s[k]}},
  location:{search:'',href:'https://x/',reload(){}}, history:{pushState(){},replaceState(){},back(){}},
  navigator:{serviceWorker:{register:async()=>{}}}, addEventListener(){}, matchMedia:()=>({matches:false}),
  fetch: async (url,opts)=>{ calls.push({url,opts}); return respond(url,opts); }, Image:function(){}, requestAnimationFrame:f=>0, innerWidth:400, innerHeight:800, scrollTo(){}};
ctx.window=ctx; ctx.window.Telegram=undefined;
vm.createContext(ctx);
vm.runInContext(code+'\n;globalThis.__t={showGuestForm,guestOrder,telTozala,checkout,setTolov,tolovHtml,get SAYT(){return SAYT},set SAYT(v){SAYT=v},get cart(){return cart},set cart(v){cart=v},IN_TG};',ctx);
const T=ctx.__t; let fail=0; const ok=(n,c)=>{console.log((c?'  OK   ':'  XATO ')+n); if(!c) fail++;};
(async()=>{
  await new Promise(r=>setTimeout(r,50));
  ok('brauzerda IN_TG=false', T.IN_TG===false);
  ok('tel 9 raqam', T.telTozala('90 123 45 67')==='998901234567');
  ok('tel qisqa rad', T.telTozala('+998 90 123')==='');
  T.cart={p1:{id:'p1',name:'Choynak',price:150000,qty:2,photo:''}};
  calls.length=0;
  await T.checkout();
  ok('checkout -> forma ochildi', els.cartBody.innerHTML.includes('gIsm'));
  ok('Telegram /api/order chaqirilmadi', !calls.some(c=>String(c.url).includes('/api/order')));
  ok('nasiya o\'chiq — tanlov yo\'q', !els.cartBody.innerHTML.includes('Alif'));
  // validatsiya
  document.getElementById("gIsm").value='A'; document.getElementById("gTel").value='+998 90 123 45 67'; document.getElementById("gManzil").value='Qo\'qon';
  await T.guestOrder(); ok('ism xatosi', document.getElementById("gXato").textContent.includes('Ismingizni'));
  document.getElementById("gIsm").value='Aziza'; document.getElementById("gTel").value='+998 90 12';
  await T.guestOrder(); ok('telefon xatosi', document.getElementById("gXato").textContent.includes('Telefon'));
  document.getElementById("gTel").value='+998 90 123 45 67'; document.getElementById("gIzoh").value='Kechqurun'; document.getElementById("gWeb").value='';
  respond=(url)=> url.includes('/api/sayt/buyurtma') ? {ok:true,status:200,json:async()=>({ok:true,text:'✅ Buyurtmangiz qabul qilindi!'})} : {ok:false,status:404,json:async()=>({})};
  calls.length=0;
  await T.guestOrder();
  const c=calls.find(c=>String(c.url).endsWith('/api/sayt/buyurtma'));
  ok('POST /api/sayt/buyurtma', !!c && c.opts.method==='POST');
  const b=c?JSON.parse(c.opts.body):{};
  ok('body: items faqat id+qty', JSON.stringify(b.items)==='[{"id":"p1","qty":2}]');
  ok('body: ism/telefon/manzil/izoh', b.name==='Aziza'&&b.phone==='+998 90 123 45 67'&&b.address==="Qo'qon"&&b.comment==='Kechqurun');
  ok('body: yetkazish pickup', b.delivery==='pickup' && b.website==='');
  ok('savat tozalandi', Object.keys(T.cart).length===0);
  ok('tayyor oynasi', els.cartBody.innerHTML.includes('qabul qilindi'));
  ok('ma\'lumot eslab qolindi', ctx.localStorage.getItem('uybop_mehmon').includes('Aziza'));
  // server xatosi
  T.cart={p1:{id:'p1',name:'Choynak',price:150000,qty:1,photo:''}};
  await T.checkout();
  ok('qayta ochilganda ism to\'ldirilgan', els.cartBody.innerHTML.includes('value="Aziza"'));
  document.getElementById("gIsm").value='Aziza'; document.getElementById("gTel").value='901234567'; document.getElementById("gManzil").value='Qo\'qon';
  respond=()=>({ok:false,status:429,json:async()=>({ok:false,text:'⏳ Juda ko\'p urinish.'})});
  await T.guestOrder();
  ok('server xatosi ko\'rsatildi, savat saqlandi', document.getElementById("gXato").textContent.includes('Juda')&&Object.keys(T.cart).length===1);
  respond=()=>{throw new Error('net')};
  await T.guestOrder(); ok('tarmoq xatosi', document.getElementById("gXato").textContent.includes('Internet'));
  // nasiya
  T.SAYT={buyurtma:true,nasiya:true};
  await T.checkout(); ok('nasiya yoqilganda tanlov chiqadi', els.cartBody.innerHTML.includes('Alif Nasiya'));
  T.setTolov('nasiya');
  document.getElementById("gIsm").value='Aziza'; document.getElementById("gTel").value='901234567'; document.getElementById("gManzil").value='Qo\'qon';
  respond=()=>({ok:true,status:200,json:async()=>({ok:true,text:'ok'})}); calls.length=0;
  await T.guestOrder();
  ok('body: payment=nasiya', JSON.parse(calls[0].opts.body).payment==='nasiya');
  // o'chirilgan
  T.SAYT={buyurtma:false,nasiya:false}; T.cart={p1:{id:'p1',name:'x',price:1,qty:1}};
  els.cartBody.innerHTML='';
  await T.checkout(); ok('SAYT.buyurtma=false -> forma yo\'q', !els.cartBody.innerHTML.includes('gIsm'));
  console.log(fail?`${fail} xato`:'hammasi o\'tdi'); process.exit(fail?1:0);
})();
