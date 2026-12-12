'use strict';
const {db,esc,safeURL,read,write,list,matches}=SM,$=s=>document.querySelector(s);let lang=read('sm-language','ar'),data=structuredClone(SM_SEED),filter='all',groupFilter='all',featured=false,session=null,loading=false,authMode='login';
let cart=read('sm-cart',{}),favs=read('sm-favs',[]);if(!cart||typeof cart!=='object'||Array.isArray(cart))cart={};if(!Array.isArray(favs))favs=[];
const t=(ar,en)=>lang==='ar'?ar:en,field=(o,k)=>o?.[k+'_'+lang]||o?.[k+'_ar']||'',money=n=>new Intl.NumberFormat(lang==='ar'?'ar-SA':'en-SA',{maximumFractionDigits:2}).format(n)+' '+t('ر.س','SAR');
const groupMeta={
 home_school:[['تجهيزات غرف ألعاب المنازل والمدارس','Home & school playroom equipment'],5],
 center_halls:[['تجهيزات صالات الألعاب (المراكز)','Play-centre equipment'],6],
 challenge:[['المتاهات','Mazes'],10],
 trampoline:[['الترامبولين','Trampoline'],20],
 climbing:[['التسلق','Climbing'],30],
 slides:[['الزحاليق','Slides'],40],
 softplay:[['السوفت بلاي','Soft play'],50],
 installation:[['لوازم التركيب','Installation supplies'],60],
 sand:[['الرمل وملحقاته','Sand & accessories'],70],
 flooring:[['الأرضيات والحماية','Flooring & protection'],80],
 foam:[['الفوم والحماية','Foam & safety'],90],
 safety:[['الحواجز والسلامة','Barriers & safety'],100],
 interactive:[['الألعاب التفاعلية','Interactive games'],110],
 rides:[['الألعاب الدوارة','Rides'],120],
 roadplay:[['ألعاب الطرق والتمثيل','Role-play & road games'],130],
 inflatable:[['الألعاب الهوائية','Inflatables'],140],
 other:[['منتجات أخرى','Other products'],999]
};
const rowMeta={halls:['صالات الألعاب','Play centres'],mazes:['المتاهات','Mazes'],trampoline:['الترامبولين','Trampolines'],balls:['أحواض الكور','Ball pits'],slides:['الزحاليق','Slides'],rooms:['تجهيزات الغرف','Playrooms']};
const rowType=p=>{const m=String(p?.aliases||'').match(/sm-row:([a-z]+)/);return m?m[1]:''};
const groupLabel=k=>{const g=groupMeta[k]||groupMeta.other;return t(g[0][0],g[0][1])};
const groupOrder=k=>(groupMeta[k]||groupMeta.other)[1];
const discountPct=p=>Math.max(0,Math.min(100,Number(p?.discount_percent)||0));
const unitPrice=p=>{const base=Number(p?.price)||0;return Math.round((base*(1-discountPct(p)/100))*100)/100};
const hasPrice=p=>p?.price_visible!==false;
const vatRate=.15;
const vatAmount=()=>Math.round(total()*vatRate*100)/100;
const grandTotal=()=>Math.round((total()+vatAmount())*100)/100;
const stableProductSort=(a,b)=>{const ao=Number(a?.sort_order),bo=Number(b?.sort_order);if(Number.isFinite(ao)&&Number.isFinite(bo)&&ao!==bo)return ao-bo;const ac=String(a?.created_at||''),bc=String(b?.created_at||'');if(ac&&bc&&ac!==bc)return ac.localeCompare(bc);if(ac&&!bc)return -1;if(!ac&&bc)return 1;return String(a?.id||'').localeCompare(String(b?.id||''));};
const productNumber=p=>{const list=[...data.sm_products].sort(stableProductSort);const i=list.findIndex(x=>x.id===p.id);return i>=0?i+1:''};
/* NEW_CATALOG_2026_12 */
const NEW_CATALOG_2026_12={
 home_school:[1,2,3,4,5,6,8,10,11,12,13,15,16,17,18,20,23,25,27,28,29,30,32,33,36,43,45,46,48,50,52,53,54,59,61,62,63,64,66,73,75,78,82,84,87,89,90,92,93,95,98],
 center_halls:[7,9,14,19,21,22,24,26,31,34,35,37,38,39,40,41,42,44,47,49,51,55,56,57,58,60,65,67,68,69,70,71,72,74,76,77,79,80,81,83,85,86,88,91,94,96,97,99,100,101]
};
function applyNewCatalog202612(){
 const products=Array.isArray(data.sm_products)?data.sm_products:[];
 for(const [group,nums] of Object.entries(NEW_CATALOG_2026_12)){
  const source=products.filter(p=>p.group_key===group).sort(stableProductSort);
  source.forEach(p=>p.published=false);
  nums.forEach((n,i)=>{
   const p=source[i];
   if(!p)return;
   const folder=group==='home_school'?'rooms':'halls';
   const nn=String(n).padStart(3,'0');
   p.category='games';
   p.group_key=group;
   p.name_ar=`تصميم ${String(n).padStart(2,'0')}`;
   p.name_en=`Design ${n}`;
   p.image=`assets/catalog-2026-12/${folder}/design-${nn}.webp`;
   p.gallery=[];
   p.published=true;
   p.aliases=`${String(p.aliases||'').replace(/\s*catalog-2026-12:\d+/g,'').trim()} catalog-2026-12:${n}`.trim();
  });
 }
}


function dimensionsLine(p){
 const vals=[
  p?.height_text?`${t('الارتفاع','Height')} ${esc(p.height_text)}`:'',
  p?.width_text?`${t('العرض','Width')} ${esc(p.width_text)}`:'',
  p?.length_text?`${t('الطول','Length')} ${esc(p.length_text)}`:''
 ].filter(Boolean);
 return vals.length?`<div class="productDimensionsInline">${vals.join(' <span class="dimX">×</span> ')}</div>`:'';
}


const paths={menu:'M4 6h16M4 12h16M4 18h16',search:'M21 21l-6-6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',cart:'M5 7h14l2 14H3L5 7M8 8V6a4 4 0 0 1 8 0v2',heart:'M20 4c-3-2-6 0-8 2-2-2-5-4-8-2-5 4 0 10 8 16 8-6 13-12 8-16',home:'M2 11L12 3l10 8M5 9v12h14V9M10 21v-7h4v7',account:'M7 6a5 5 0 1 0 10 0 5 5 0 0 0-10 0M3 22v-3a9 9 0 0 1 18 0v3',box:'M3 6l9-4 9 4v13l-9 4-9-4V6M3 6l9 5 9-5M12 11v12',phone:'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-8 4-20-8-16-16'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.box}"/></svg>`;
function toast(msg){$('#toast').textContent=msg;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',4000)}
let revealObserver=null;
function setupRevealAnimations(){
  const items=[...document.querySelectorAll('#view .card,#view .catalogGroup,#view .serviceCard,#view .center,#view .aboutPage,#view .panel:not(.productDetail)')];
  if(revealObserver){try{revealObserver.disconnect()}catch(_){} }
  items.forEach((el,i)=>{
    el.classList.remove('scrollShown');
    el.classList.add('scrollFade');
    el.style.setProperty('--reveal-delay',`${Math.min(i%8,7)*45}ms`);
  });
  if(!('IntersectionObserver' in window)){items.forEach(el=>el.classList.add('scrollShown'));return;}
  revealObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('scrollShown');
      }else{
        entry.target.classList.remove('scrollShown');
      }
    });
  },{threshold:[0,.08,.2,.4,.65],rootMargin:'0px 0px -2% 0px'});
  items.forEach(el=>revealObserver.observe(el));
}
function playAddBurst(button){
  if(!button)return;
  button.classList.remove('addImpact','addShockwave');
  void button.offsetWidth;
  button.classList.add('addImpact','addShockwave');
  setTimeout(()=>button.classList.remove('addImpact','addShockwave'),650);
}
function bounceElement(el,cls='uiBounce'){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);setTimeout(()=>el.classList.remove(cls),650)}
function route(){return location.hash.slice(1)||'home'}function go(r){if(route()===r)render();else location.hash=r;window.scrollTo(0,0)}
function open(title,html){$('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=html;if(!$('#drawer').open)$('#drawer').showModal()}function close(){$('#drawer').close()}
function persist(){write('sm-cart',cart);write('sm-favs',favs);shell()}
function setting(){return data.sm_settings[0]||SM_SEED.sm_settings[0]}
function cleanUsername(v){return String(v||'').trim().replace(/\s+/g,' ')}
async function usernameEmail(username){const normalized=cleanUsername(username).toLocaleLowerCase('en-US');const bytes=new TextEncoder().encode(normalized);const hash=await crypto.subtle.digest('SHA-256',bytes);const hex=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');return `u_${hex.slice(0,40)}@users.smilemakers.local`}
function accountName(user){return cleanUsername(user?.user_metadata?.username)||t('مستخدم','User')}
function phoneNumber(){return setting().phone||'0550204344'}
function whatsappDigits(){return String(setting().whatsapp||phoneNumber()||'').replace(/\D/g,'')}
function whatsappURL(){const n=whatsappDigits();return n?`https://wa.me/${n}`:''}
function mapURL(){return safeURL(setting().map||setting().location_url||'https://maps.google.com/?q=Riyadh,Saudi+Arabia')}
function locationText(){return field(setting(),'location')||t('الرياض، المملكة العربية السعودية','Riyadh, Saudi Arabia')}
function linkMeta(k){const links={whatsapp:{href:whatsappURL(),label:t('واتساب','WhatsApp')},instagram:{href:safeURL(setting().instagram),label:'Instagram'},facebook:{href:safeURL(setting().facebook),label:'Facebook'},tiktok:{href:safeURL(setting().tiktok),label:'TikTok'},youtube:{href:safeURL(setting().youtube),label:'YouTube'},catalog:{href:safeURL(setting().catalog),label:t('الكتالوج','Catalog')},website:{href:safeURL(setting().website),label:t('الموقع الإلكتروني','Website')},location:{href:mapURL(),label:t('الموقع','Location')},phone:{href:`tel:${phoneNumber()}`,label:t('اتصال','Call')}};return links[k]}
function externalLinks(keys,extra=''){return keys.map(k=>{const item=linkMeta(k);if(!item||!item.href)return '';const external=!item.href.startsWith('tel:');return `<a class="social ${extra} ${k}" href="${esc(item.href)}" ${external?'target="_blank" rel="noopener"':''}>${socialIcon(k)}<span>${esc(item.label)}</span></a>`}).join('')}
function socialLinks(){return externalLinks(['whatsapp','instagram','facebook','tiktok','youtube','catalog','location'])}
function contactCard(key,title,value){const item=linkMeta(key);if(!item||!item.href)return '';const external=!item.href.startsWith('tel:');return `<a class="contactCard ${key}" href="${esc(item.href)}" ${external?'target="_blank" rel="noopener"':''}><span class="contactCardIcon">${socialIcon(key)}</span><strong>${esc(title)}</strong><small>${esc(value)}</small></a>`}
function ensureFloatingWhatsApp(){let floating=$('.whatsappFloat');const url=whatsappURL();if(!url){if(floating)floating.remove();return;}if(!floating){floating=document.createElement('a');floating.className='whatsappFloat';document.body.appendChild(floating);}floating.href=url;floating.target='_blank';floating.rel='noopener';floating.innerHTML=`<span class="iconWrap">${socialIcon('whatsapp')}</span><span class="floatText">${t('واتساب','WhatsApp')}</span>`;floating.setAttribute('aria-label',t('واتساب','WhatsApp'));floating.onclick=()=>bounceElement(floating,'whatsappJump');}
function shell(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';$('#language').textContent=t('English','العربية');$('#brand').textContent=field(setting(),'brand');$('.logo img').src=safeURL(setting().logo||'assets/logo.jpg');$('#tagline').textContent=t('تجهيزات ألعاب الأطفال وقطع الغيار','Play equipment & spare parts');$('#menuIcon').innerHTML=icon('menu');$('#searchIcon').innerHTML=icon('search');$('#cartIcon').innerHTML=icon('cart')+`<b>${Object.values(cart).reduce((s,n)=>s+(Number(n)||0),0)}</b>`;$('#query').placeholder=t('ابحث عن لعبة أو قطعة غيار…','Search games and spare parts…');$('#category').innerHTML=[['all','كل الأقسام','All categories'],['games','الألعاب','Games'],['parts','قطع الغيار','Spare parts']].map(([v,a,b])=>`<option value="${v}" ${filter===v?'selected':''}>${t(a,b)}</option>`).join('');const sortValue=$('#sort').value;$('#sort').innerHTML=[['default','الترتيب الافتراضي','Default order'],['low','السعر: الأقل أولًا','Price: low to high'],['high','السعر: الأعلى أولًا','Price: high to low']].map(([v,a,b])=>`<option value="${v}" ${sortValue===v?'selected':''}>${t(a,b)}</option>`).join('');$('#bottom').innerHTML=[['home','الرئيسية','Home','home'],['favorites','المفضلة','Favorites','heart'],['products','المنتجات','Products','box'],['contact','تواصل معنا','Contact','phone']].map(([r,a,b,i])=>`<button data-route="${r}" class="${route()===r?'active':''}">${icon(i)}<small>${t(a,b)}</small></button>`).join('');$('#footer').innerHTML=`<div class="footerGrid"><section class="footerBrand"><h2>${esc(field(setting(),'brand'))}</h2><p>${t('تصميم وتصنيع وتجهيز المشاريع الترفيهية ونخدم مختلف مناطق المملكة.','Design, manufacturing and installation of play projects across Saudi Arabia.')}</p><div class="footerActions">${externalLinks(['whatsapp','phone','location'],'footerAction')}</div><p class="locationLine">${socialIcon('location')}<span>${esc(locationText())}</span></p></section><section><h3>${t('روابط سريعة','Quick links')}</h3><div class="footerNav">${data.sm_pages.filter(p=>p.slug!=='hero').map(p=>`<a href="#page/${esc(p.slug)}">${esc(field(p,'title'))}</a>`).join('')}<a href="#centers">${t('أعمالنا والمراكز','Projects & centres')}</a><a href="#products">${t('المنتجات','Products')}</a><a href="#contact">${t('تواصل معنا','Contact')}</a></div></section><section><h3>${t('تابعنا وروابطنا','Our links')}</h3><div class="footerActions">${socialLinks()}</div></section></div>`;ensureFloatingWhatsApp();}
function productCard(p){
 const name=esc(field(p,'name')),pct=discountPct(p),priceKnown=hasPrice(p),now=unitPrice(p),oldPrice=Number(p.price)||0;
 const priceHtml=priceKnown?(pct?`<div class="priceStack"><span class="oldPrice">${money(oldPrice)}</span><span class="price">${money(now)}</span></div>`:`<div class="price">${money(now)}</div>`):`<div class="price requestPrice">${t('السعر عند الطلب','Price on request')}</div>`;
 return `<article class="card"><span class="productNumber">#${productNumber(p)}</span>${pct?`<div class="discountRibbon">${t('خصم','OFF')} ${pct}%</div>`:''}<button class="wish ${favs.includes(p.id)?'active':''}" data-fav="${p.id}" aria-label="${t('المفضلة','Favorite')}">${icon('heart')}</button><a href="#product/${p.id}" class="photo">${p.image?`<img src="${esc(safeURL(p.image))}" alt="${name}" loading="lazy" onload="this.classList.add('loaded')" onerror="this.classList.add('loaded')">`:`<span>${t('الصورة غير متاحة','Image unavailable')}</span>`}</a><h3><a href="#product/${p.id}">${name}</a></h3>${dimensionsLine(p)}${priceHtml}<div class="unit">${priceKnown?esc(field(p,'unit')):''}</div><button class="add" data-add="${p.id}">${t('أضف للطلب','Add to request')}</button></article>`;
}
function catalog(){
 let products=data.sm_products.filter(p=>{
   const equipment=['home_school','center_halls'].includes(p.group_key);
   const groupMatch=groupFilter==='all'||(groupFilter==='spares'?!equipment:p.group_key===groupFilter);
   const homeMatch=route()!=='home'||equipment;
   return (filter==='all'||p.category===filter)&&groupMatch&&homeMatch&&(!featured||p.featured)&&matches(p,$('#query').value)&&(route()!=='favorites'||favs.includes(p.id));
 }); products.sort((a,b)=>{const ra=rowType(a),rb=rowType(b);if(ra&&rb&&ra!==rb)return ['halls','mazes','trampoline','balls','slides','rooms'].indexOf(ra)-['halls','mazes','trampoline','balls','slides','rooms'].indexOf(rb);if(ra&&!rb)return -1;if(!ra&&rb)return 1;return stableProductSort(a,b)});
 if($('#sort').value==='low')products.sort((a,b)=>unitPrice(a)-unitPrice(b));
 if($('#sort').value==='high')products.sort((a,b)=>unitPrice(b)-unitPrice(a));
 const sectionTitle=route()==='favorites'?t('المفضلة','Favorites'):(route()==='home'?t('التجهيزات','Equipment'):(groupFilter==='spares'?t('قطع الغيار','Spare parts'):t('الألعاب وقطع الغيار','Games & spare parts')));
 const head=`<div class="row"><h2>${sectionTitle}</h2><span>${products.length} ${t('منتج','products')}</span></div>`;
 const leadTime = groupFilter==='center_halls'
 ? t('فترة التجهيز: ٤٥ يوم بعد توقيع العقد','Preparation period: 45 days after signing the contract')
 : groupFilter==='home_school'
 ? t('فترة التجهيز: 37 يوم من التحويل أو توقيع العقد','Preparation period: 37 days from payment transfer or contract signing')
 : groupFilter==='spares'
 ? t('قطع الغيار: أسبوع بعد التحويل','Spare parts: one week after payment transfer')
 : '';
 const leadTimeHtml=leadTime?`<div class="sectionLeadTime">${esc(leadTime)}</div>`:'';
 if(!products.length)return head+leadTimeHtml+`<p class="empty">${t('لا توجد منتجات مطابقة. جرّب كلمة أخرى.','No matching products. Try another keyword.')}</p>`;
 const groups=[...new Set(products.map(p=>p.group_key||'other'))].sort((a,b)=>groupOrder(a)-groupOrder(b));
 return head+leadTimeHtml+`<div class="catalogGroups">${groups.map(g=>{const subset=products.filter(p=>(p.group_key||'other')===g);return `<section class="catalogGroup"><div class="groupTitle"><h3>${esc(groupLabel(g))}</h3><span>${subset.length}</span></div><div class="grid">${subset.map(productCard).join('')}</div></section>`}).join('')}</div>`;
}
function cartRows(){return Object.entries(cart).map(([id,n])=>{const p=data.sm_products.find(p=>p.id===id),known=p&&hasPrice(p),sum=p?unitPrice(p)*n:0;return `<div class="cartrow">${p?.image?`<img src="${esc(safeURL(p.image))}" alt="">`:'<span></span>'}<div>${esc(p?field(p,'name'):t('منتج غير متاح — احذفه لإكمال الطلب','Unavailable item — remove to continue'))}<small>${p?(known?money(sum):t('السعر عند الطلب','Price on request')):''}</small><button type="button" data-remove="${id}">${t('حذف','Remove')}</button></div><div class="qty"><button type="button" data-delta="-1" data-id="${id}">−</button><input type="number" min="1" max="100000" value="${Number(n)}" data-qty="${id}" aria-label="${t('الكمية','Quantity')}"><button type="button" data-delta="1" data-id="${id}">+</button></div></div>`}).join('')}
function total(){return Object.entries(cart).reduce((sum,[id,n])=>{const p=data.sm_products.find(p=>p.id===id);return sum+(p&&hasPrice(p)?unitPrice(p)*n:0)},0)}
function refreshCart(){const f=$('#orderForm');const values=f?Array.from(f.elements).filter(x=>x.name&&!x.dataset.qty).map(x=>[x.name,x.value,x.checked]):[];if($('#drawer').open)showCart();else{render();const next=$('#orderForm');if(next)for(const [name,value,checked]of values){const el=next.elements.namedItem(name);if(el){el.value=value;el.checked=checked;}}}}
function showCart(){open(t('سلة الطلب','Your cart'),Object.keys(cart).length?`${cartRows()}<div class="cartTotals"><div><span>${t('الإجمالي قبل الضريبة','Subtotal')}</span><b>${money(total())}</b></div><div><span>${t('ضريبة القيمة المضافة 15%','VAT 15%')}</span><b>${money(vatAmount())}</b></div><div class="grand"><span>${t('الإجمالي شامل الضريبة','Total incl. VAT')}</span><b>${money(grandTotal())}</b></div></div><p class="hint">${t('المنتجات المكتوب عليها «السعر عند الطلب» لا تدخل في الإجمالي وسيتم تسعيرها بعد المراجعة.','Items marked “Price on request” are quoted after review and are not included in this total.')}</p><button class="primary" data-action="checkout">${t('متابعة الطلب','Continue')}</button>`:`<p>${t('سلتك فارغة','Your cart is empty')}</p>`)}
function input(k,ar,en,type='text',required=true){return `<label>${t(ar,en)}${required?' *':''}<input name="${k}" type="${type}" ${required?'required':''} ${type==='tel'?'pattern="[+0-9 ()-]{9,20}"':''}></label>`}
function checkout(){return `<h1>${t('طلب عرض سعر','Request a quotation')}</h1><form id="orderForm"><section class="panel"><h2>${t('نوع العميل','Customer type')}</h2><div class="customerTypePicker"><label><input type="radio" name="customer_type" value="business"> <span>${t('مؤسسة','Business')}</span></label><label><input type="radio" name="customer_type" value="individual" checked> <span>${t('عميل فردي','Individual')}</span></label></div></section><section class="panel"><h2>${t('بيانات التواصل','Contact details')}</h2><div id="businessFields" class="formgrid">${input('company','اسم المؤسسة','Business name')}${input('contact_name','اسم المسؤول','Contact person')}${input('tax_number','الرقم الضريبي','Tax number','text',false)}${input('national_address','العنوان الوطني','National address')}${input('recipient_name','اسم المستلم','Recipient name')}${input('recipient_phone','جوال المستلم','Recipient mobile','tel')}</div><div id="individualFields" class="formgrid" hidden>${input('individual_name','الاسم','Name')}${input('individual_phone','رقم الجوال','Mobile number','tel')}</div></section><section class="panel"><h2>${t('ملخص الطلب','Order summary')}</h2>${cartRows()}<div class="cartTotals"><div><span>${t('الإجمالي','Subtotal')}</span><b>${money(total())}</b></div><div><span>${t('ضريبة القيمة المضافة 15%','VAT 15%')}</span><b>${money(vatAmount())}</b></div><div class="grand"><span>${t('الإجمالي النهائي','Final total')}</span><b>${money(grandTotal())}</b></div></div><p class="hint">${t('المنتجات بدون سعر ثابت سيتم تسعيرها عند مراجعة الطلب، وقد تتغير تكلفة الشحن حسب الموقع.','Items without a fixed price are quoted after review; shipping may vary by location.')}</p></section><section class="panel"><label>${t('ملاحظات','Notes')}<textarea name="notes" rows="4"></textarea></label><label><input name="accepted" type="checkbox" required> ${t('أوافق على','I accept the')} <a href="#page/terms" target="_blank">${t('شروط الطلب','order terms')}</a></label><p class="error" id="orderError"></p><button class="primary" ${!db?'disabled':''}>${t('تأكيد طلب عرض السعر','Submit quotation request')}</button></section></form>`}
function setupOrderType(){const f=$('#orderForm');if(!f)return;const business=$('#businessFields'),individual=$('#individualFields');if(!business||!individual)return;const sync=()=>{const checked=f.querySelector('input[name="customer_type"]:checked');const type=checked?checked.value:'individual';const isIndividual=type==='individual';business.hidden=isIndividual;individual.hidden=!isIndividual;business.style.display=isIndividual?'none':'grid';individual.style.display=isIndividual?'grid':'none';business.setAttribute('aria-hidden',isIndividual?'true':'false');individual.setAttribute('aria-hidden',isIndividual?'false':'true');business.querySelectorAll('input').forEach(el=>{el.disabled=isIndividual;if(['company','contact_name','national_address','recipient_name','recipient_phone'].includes(el.name))el.required=!isIndividual});individual.querySelectorAll('input').forEach(el=>{el.disabled=!isIndividual;el.required=isIndividual})};f.querySelectorAll('input[name="customer_type"]').forEach(el=>el.addEventListener('change',sync));sync()}
function account(){if(session){const phone=String(session.user?.user_metadata?.phone||'');return `<section class="panel accountPanel"><h1>${t('حسابي','My account')}</h1><div class="accountIdentity"><span class="accountAvatar">${icon('account')}</span><div><strong>${esc(accountName(session.user))}</strong><small>${t('حساب عميل','Customer account')}</small>${phone?`<small dir="ltr">+${esc(phone)}</small>`:''}</div></div><div class="accountActions"><button data-action="orders">${t('طلباتي','My orders')}</button><button data-action="logout">${t('تسجيل الخروج','Sign out')}</button></div></section><div id="myOrders"></div>`}const signup=authMode==='signup';return `<section class="panel authPanel"><h1>${signup?t('إنشاء حساب جديد','Create account'):t('تسجيل الدخول','Sign in')}</h1><div class="authTabs"><button type="button" data-auth-mode="login" class="${!signup?'active':''}">${t('تسجيل الدخول','Sign in')}</button><button type="button" data-auth-mode="signup" class="${signup?'active':''}">${t('إنشاء حساب','Create account')}</button></div><p class="hint">${signup?t('اكتب اسم مستخدم ورقم جوال سعودي وكلمة مرور. بعد كده هتدخل بالاسم والباسورد فقط.','Choose a username, Saudi mobile number and password. Later you will sign in with username and password only.'):t('اكتب اسم المستخدم وكلمة المرور.','Enter your username and password.')}</p><form id="authForm"><input type="hidden" name="mode" value="${signup?'signup':'login'}"><div class="formgrid">${input('username','اسم المستخدم','Username','text')}${signup?input('phone','رقم الجوال السعودي','Saudi mobile number','tel'):''}${input('password','كلمة المرور (8 أحرف على الأقل)','Password (at least 8 characters)','password')}${signup?input('confirm_password','تأكيد كلمة المرور','Confirm password','password'):''}</div><p class="authHelp">${signup?t('اسم المستخدم من 3 إلى 30 حرفًا، وممكن عربي أو إنجليزي أو أرقام.','Username must be 3–30 characters and can use Arabic/English letters or numbers.'):''}</p><p class="error" id="authError"></p><button class="primary" ${!db?'disabled':''}>${signup?t('إنشاء الحساب','Create account'):t('تسجيل الدخول','Sign in')}</button>${!db?`<p>${t('الحسابات غير مفعّلة حتى اكتمال الربط.','Accounts are not enabled until setup is complete.')}</p>`:''}</form></section>`}
function render(){const r=route();if(r==='home'){filter='all';groupFilter='all';featured=false;const q=$('#query');if(q)q.value='';}shell();let html='';if(['home','products','favorites'].includes(r)){const hero=data.sm_pages.find(p=>p.slug==='hero');if(r==='home'&&hero)html+=`<section class="hero">${hero.image?`<img src="${esc(safeURL(hero.image))}" alt="">`:''}<div><span class="locationBadge">${socialIcon('location')}<span>${esc(locationText())}</span></span><h1>${esc(field(hero,'title'))}</h1><p>${esc(field(hero,'body'))}</p></div></section>`;html+=`<nav class="sectionNav">${[['page/about','من نحن','About'],['page/services','خدماتنا','Services'],['centers','أعمالنا والمراكز','Our projects'],['contact','تواصل معنا','Contact']].map(([r,a,en])=>`<button data-route="${r}">${t(a,en)}</button>`).join('')}</nav><div class="chips homeMainChips"><button data-group-filter="center_halls" class="homeChip centersChip ${groupFilter==='center_halls'?'active':''}">${t('تجهيز صالات الألعاب','Play centres')}</button><button data-group-filter="home_school" class="homeChip roomsChip ${groupFilter==='home_school'?'active':''}">${t('تجهيز غرف ألعاب المنازل والمدارس','Home & school rooms')}</button><button data-group-filter="spares" class="homeChip sparePartsChip ${groupFilter==='spares'?'active':''}">${t('قطع الغيار','Spare parts')}</button><button data-route="centers" class="homeChip projectsChip">${t('أعمالنا','Our projects')}</button></div>`+catalog();}else if(r==='checkout')html=Object.keys(cart).length?checkout():`<p class="empty">${t('أضف منتجات للسلة أولًا','Add products to your cart first')}</p>`;else if(r==='account'){go('home');return;}else if(r==='centers')html=`<h1>${t('من أعمال المؤسسة','Our projects')}</h1><div class="centers">${data.sm_centers.map(c=>`<button class="center" data-center="${esc(c.id)}">${c.image?`<img src="${esc(safeURL(c.image))}" alt="">`:''}<h3>${c.logo?`<img class="centerLogo" src="${esc(safeURL(c.logo))}" alt="">`:''}${esc(field(c,'name'))}</h3><p>${esc(field(c,'city'))}</p><span>${t('عرض صور المركز','View gallery')}</span></button>`).join('')}</div>`;else if(r==='contact')html=`<section class="panel contactPage"><div class="contactHeader"><div><h1>${t('تواصل معنا','Contact us')}</h1><p>${t('اختر وسيلة التواصل المناسبة وسنخدمك في تجهيز مشروعك الترفيهي.','Choose the easiest contact method and we will help you equip your play project.')}</p></div><span class="locationBadge large">${socialIcon('location')}<span>${esc(locationText())}</span></span></div><div class="contactCards">${contactCard('whatsapp',t('واتساب','WhatsApp'),phoneNumber())}${contactCard('phone',t('اتصال مباشر','Direct call'),phoneNumber())}${contactCard('location',t('اللوكيشن','Location'),locationText())}</div><h2>${t('روابطنا الأساسية','Main links')}</h2><div class="footerActions contactLinks">${socialLinks()}</div></section>`;else if(r.startsWith('page/')){const p=data.sm_pages.find(p=>p.slug===r.slice(5));if(p&&p.slug==='services'){const cards=[
['ضمان المصنع','Factory warranty','ضمان لمدة سنة كاملة ضد عيوب التجهيز.','A full one-year warranty against equipment defects.'],
['الإشراف على الديكور','Décor supervision','الإشراف الكامل على أعمال الديكور والتصميم الداخلي بما يتناسب مع هوية المشروع.','Full supervision of décor and interior design.'],
['اختيار الموقع الاستراتيجي','Strategic site selection','مساعدتك في اختيار الموقع الأنسب لضمان نجاح المشروع واستقطاب العملاء.','Helping you choose the best project location.'],
['تخليص الإجراءات الحكومية','Government procedures','المساعدة في استكمال الإجراءات والتراخيص الحكومية اللازمة للمشروع.','Assistance with government procedures and licenses.'],
['توفير فرق الصيانة','Maintenance teams','توفير العمالة الفنية المتخصصة في أعمال الصيانة لضمان استمرارية التشغيل.','Providing specialized maintenance teams.'],
['تدريب فريق العمل','Staff training','تأهيل وتدريب الموظفين على إدارة وتشغيل المراكز الترفيهية بكفاءة.','Staff training for efficient operation.'],
['استشارات ترفيهية مجانية','Free entertainment consultancy','تقديم استشارات متخصصة في مجال الترفيه لدعم أصحاب المشاريع والمستثمرين.','Free specialized entertainment consultancy.'],
['التسويق والحملات الإعلانية','Marketing & advertising','إعداد وتنفيذ حملة إعلانية احترافية لدعم انطلاقة المشروع وتعزيز انتشاره.','Professional marketing and advertising campaigns.']
];html=`<section class="panel servicesPage"><h1>${esc(field(p,'title'))}</h1><p class="servicesIntro">${esc(field(p,'body'))}</p><div class="servicesGrid">${cards.map((c,i)=>`<article class="serviceCard"><span>${String(i+1).padStart(2,'0')}</span><h3>${t(c[0],c[1])}</h3><p>${t(c[2],c[3])}</p></article>`).join('')}</div></section>`}else if(p&&p.slug==='about'){html=`<section class="panel aboutPage"><div class="aboutTitle"><span></span><h1>${esc(field(p,'title'))}</h1><span></span></div><p>${esc(field(p,'body'))}</p></section>`}else html=p?`<section class="panel"><h1>${esc(field(p,'title'))}</h1>${p.image?`<img class="pageImage" src="${esc(safeURL(p.image))}" alt="${esc(field(p,'title'))}"><small>${t('تصور توضيحي للتجهيزات','Illustrative equipment concept')}</small>`:''}<p>${esc(field(p,'body'))}</p></section>`:t('الصفحة غير موجودة','Page not found')}else if(r.startsWith('product/')){const p=data.sm_products.find(p=>p.id===r.slice(8));if(p){const gallery=[p.image,...(Array.isArray(p.gallery)?p.gallery:[])].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i),pct=discountPct(p),known=hasPrice(p),price=unitPrice(p);html=`<section class="panel productDetail">${pct?`<div class="discountRibbon detailDiscount">${t('خصم','OFF')} ${pct}%</div>`:''}${gallery.length?`<button type="button" class="detailImageZoomTrigger" data-zoom-current aria-label="${t('تكبير الصورة','Zoom image')}"><img id="detailImage" src="${esc(safeURL(gallery[0]))}" alt="${esc(field(p,'name'))}"><span class="detailZoomHint">${t('اضغط للتكبير','Tap to zoom')}</span></button>${gallery.length>1?`<div class="productThumbs">${gallery.map((u,i)=>`<button type="button" data-product-image="${esc(safeURL(u))}" class="${i===0?'active':''}"><img src="${esc(safeURL(u))}" alt=""></button>`).join('')}</div>`:''}`:''}<span class="detailProductNumber">#${productNumber(p)}</span>${dimensionsLine(p)}<h1>${esc(field(p,'name'))}</h1><p>${esc(field(p,'description'))}</p>${field(p,'options')?`<div class="productOptions"><strong>${t('الخيارات المتاحة','Available options')}</strong><p>${esc(field(p,'options'))}</p></div>`:''}<div class="detailPrice">${known?(pct?`<span class="oldPrice">${money(Number(p.price)||0)}</span><strong class="price">${money(price)}</strong>`:`<strong class="price">${money(price)}</strong>`):`<strong class="price requestPrice">${t('السعر عند الطلب','Price on request')}</strong>`}${known?`<span>${esc(field(p,'unit'))}</span>`:''}</div><button class="primary" data-add="${p.id}">${t('أضف للطلب','Add to request')}</button></section>`}else html=t('المنتج غير متاح','Product unavailable')}$('#view').innerHTML=html;requestAnimationFrame(()=>{setupRevealAnimations();setupOrderType();});}

/* PRODUCT_ZOOM_2026_12 */
let productZoomState={scale:1,x:0,y:0,pointers:new Map(),pinch:null};

function ensureProductZoom(){
 let overlay=document.getElementById('productZoomOverlay');
 if(overlay)return overlay;

 overlay=document.createElement('div');
 overlay.id='productZoomOverlay';
 overlay.className='productZoomOverlay';
 overlay.hidden=true;

 overlay.innerHTML=`<div class="productZoomStage" id="productZoomStage">
   <img id="productZoomImage" alt="">
   <div class="productZoomControls">
    <button type="button" data-pz="minus" aria-label="-">−</button>
    <button type="button" data-pz="reset">100%</button>
    <button type="button" data-pz="plus" aria-label="+">+</button>
    <button type="button" class="productZoomClose" data-pz="close" aria-label="${t('إغلاق','Close')}">×</button>
   </div>
   <div class="productZoomHelp">${t('حرّك الصورة بإصبعك واستخدم إصبعين للتكبير','Drag to move • pinch with two fingers to zoom')}</div>
  </div>`;

 document.body.appendChild(overlay);

 const stage=overlay.querySelector('#productZoomStage');
 const img=overlay.querySelector('#productZoomImage');

 const apply=()=>{
  const s=productZoomState;
  img.style.transform=`translate3d(${s.x}px,${s.y}px,0) scale(${s.scale})`;
  overlay.querySelector('[data-pz="reset"]').textContent=Math.round(s.scale*100)+'%';
 };

 const clamp=v=>Math.max(1,Math.min(7,v));

 const reset=()=>{
  productZoomState.scale=1;
  productZoomState.x=0;
  productZoomState.y=0;
  productZoomState.pointers.clear();
  productZoomState.pinch=null;
  apply();
 };

 const zoomBy=factor=>{
  productZoomState.scale=clamp(productZoomState.scale*factor);
  if(productZoomState.scale===1){
   productZoomState.x=0;
   productZoomState.y=0;
  }
  apply();
 };

 overlay.addEventListener('click',e=>{
  const btn=e.target.closest('[data-pz]');
  if(btn){
   const action=btn.dataset.pz;
   if(action==='close'){
    overlay.hidden=true;
    document.body.classList.remove('productZoomOpen');
    reset();
   }else if(action==='plus'){
    zoomBy(1.3);
   }else if(action==='minus'){
    zoomBy(1/1.3);
   }else if(action==='reset'){
    reset();
   }
   return;
  }
  if(e.target===overlay){
   overlay.hidden=true;
   document.body.classList.remove('productZoomOpen');
   reset();
  }
 });

 stage.addEventListener('wheel',e=>{
  e.preventDefault();
  zoomBy(e.deltaY<0?1.18:1/1.18);
 },{passive:false});

 stage.addEventListener('dblclick',e=>{
  e.preventDefault();
  productZoomState.scale>1?reset():zoomBy(2);
 });

 stage.addEventListener('pointerdown',e=>{
  stage.setPointerCapture?.(e.pointerId);
  productZoomState.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});

  if(productZoomState.pointers.size===2){
   const p=[...productZoomState.pointers.values()];
   productZoomState.pinch={
    distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),
    scale:productZoomState.scale
   };
  }
 });

 stage.addEventListener('pointermove',e=>{
  if(!productZoomState.pointers.has(e.pointerId))return;

  const prev=productZoomState.pointers.get(e.pointerId);
  productZoomState.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});

  if(productZoomState.pointers.size>=2){
   const p=[...productZoomState.pointers.values()].slice(0,2);
   const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);

   if(productZoomState.pinch?.distance){
    productZoomState.scale=clamp(productZoomState.pinch.scale*(d/productZoomState.pinch.distance));
    apply();
   }
  }else if(productZoomState.scale>1){
   productZoomState.x+=e.clientX-prev.x;
   productZoomState.y+=e.clientY-prev.y;
   apply();
  }
 });

 const pointerEnd=e=>{
  productZoomState.pointers.delete(e.pointerId);
  if(productZoomState.pointers.size<2)productZoomState.pinch=null;
 };

 stage.addEventListener('pointerup',pointerEnd);
 stage.addEventListener('pointercancel',pointerEnd);

 overlay._pzReset=reset;
 return overlay;
}

function openProductZoom(src){
 if(!src)return;
 const overlay=ensureProductZoom();
 const img=overlay.querySelector('#productZoomImage');
 overlay._pzReset?.();
 img.src=src;
 overlay.hidden=false;
 document.body.classList.add('productZoomOpen');
}

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.zoomCurrent!==undefined){const img=$('#detailImage');if(img)openProductZoom(img.currentSrc||img.src);return;}if(b.dataset.authMode){authMode=b.dataset.authMode;render();return}if(b.dataset.center){showCenter(b.dataset.center);return}if(b.dataset.productImage){const main=$('#detailImage');if(main){main.src=b.dataset.productImage;document.querySelectorAll('[data-product-image]').forEach(x=>x.classList.toggle('active',x===b));}return}if(b.dataset.galleryIndex){galleryIndex=Number(b.dataset.galleryIndex)-1;showCenter(galleryCenter);return}if(b.dataset.route){if(b.dataset.route==='home'){filter='all';groupFilter='all';featured=false;}if(b.closest('#bottom'))bounceElement(b);close();go(b.dataset.route)}if(b.dataset.add){playAddBurst(b);cart[b.dataset.add]=Math.min(100000,(Number(cart[b.dataset.add])||0)+1);persist();toast(t('أُضيف للسلة','Added to cart'))}if(b.dataset.fav){favs=favs.includes(b.dataset.fav)?favs.filter(x=>x!==b.dataset.fav):[...favs,b.dataset.fav];persist();render()}if(b.dataset.filter){filter=b.dataset.filter;groupFilter='all';featured=false;go('products')}if(b.dataset.groupFilter){filter=b.dataset.groupFilter==='spares'?'all':'games';groupFilter=b.dataset.groupFilter;featured=false;close();go('products')}if(b.dataset.featured){featured=!featured;render()}if(b.dataset.remove){delete cart[b.dataset.remove];persist();refreshCart()}if(b.dataset.delta){cart[b.dataset.id]=Math.max(1,Math.min(100000,Number(cart[b.dataset.id])+Number(b.dataset.delta)));persist();refreshCart()}switch(b.dataset.action){case'menu':open(t('الأقسام','Categories'),`<div class="menuList">${[['products','كل المنتجات','All products'],['products-home','تجهيزات غرف ألعاب المنازل والمدارس','Home & school playroom equipment'],['products-centers','تجهيزات صالات الألعاب (المراكز)','Play-centre equipment'],['products-spares','قطع الغيار','Spare parts'],['centers','المراكز وأعمالنا','Projects & centres'],['page/about','من نحن','About'],['page/services','خدماتنا','Services'],['page/terms','شروط الطلب','Order terms'],['contact','تواصل معنا','Contact']].map(([r,a,en])=>r==='products-home'?`<button data-group-filter="home_school">${t(a,en)}</button>`:r==='products-centers'?`<button data-group-filter="center_halls">${t(a,en)}</button>`:r==='products-spares'?`<button data-group-filter="spares">${t(a,en)}</button>`:`<button data-route="${r}">${t(a,en)}</button>`).join('')}</div>`);break;case'search':$('#searchPanel').hidden=!$('#searchPanel').hidden;if(!$('#searchPanel').hidden)$('#query').focus();break;case'cart':showCart();break;case'checkout':close();go('checkout');break;case'logout':await db.auth.signOut();session=null;render();break;case'orders':{const orders=await list('sm_orders');$('#myOrders').innerHTML=orders.map(o=>`<section class="panel"><b>${esc(o.id)}</b><p>${esc(o.status)}</p><p>${esc(o.created_at)}</p></section>`).join('')||t('لا توجد طلبات','No orders yet');break}}}catch(err){toast(err.message)}});
document.addEventListener('change',e=>{if(e.target.dataset.qty){const n=Number(e.target.value);if(!Number.isInteger(n)||n<1||n>100000){e.target.value=cart[e.target.dataset.qty];return}cart[e.target.dataset.qty]=n;persist();refreshCart()}});
document.addEventListener('submit',async e=>{if(e.target.id!=='orderForm')return;e.preventDefault();if(loading)return;loading=true;const button=e.target.querySelector('button.primary');if(button)button.disabled=true;try{if(!db)throw Error(t('الربط غير مفعّل','Not connected'));if(!Object.keys(cart).length)throw Error(t('السلة فارغة','Cart is empty'));const fd=new FormData(e.target),payload=Object.fromEntries(fd);delete payload.accepted;const type=payload.customer_type||'business';if(type==='individual'){payload.individual_phone=SM.saPhone(payload.individual_phone);if(!payload.individual_name||String(payload.individual_name).trim().length<2)throw Error(t('اكتب الاسم','Enter your name'));if(!payload.individual_phone)throw Error(t('اكتب رقم جوال سعودي صحيح يبدأ بـ 05','Enter a valid Saudi mobile number starting with 05'));payload.phone=payload.individual_phone;payload.contact_name=payload.individual_name;payload.company='';delete payload.tax_number;delete payload.national_address;delete payload.recipient_name;delete payload.recipient_phone;}else{payload.recipient_phone=SM.saPhone(payload.recipient_phone);if(!payload.company||String(payload.company).trim().length<2)throw Error(t('اكتب اسم المؤسسة','Enter the business name'));if(!payload.contact_name||String(payload.contact_name).trim().length<2)throw Error(t('اكتب اسم المسؤول','Enter the contact person'));if(!payload.recipient_phone)throw Error(t('اكتب رقم جوال سعودي صحيح يبدأ بـ 05','Enter a valid Saudi mobile number starting with 05'));payload.phone=payload.recipient_phone;}payload.email='';const id=crypto.randomUUID();const items=Object.entries(cart).map(([product_id,quantity])=>({product_id,quantity}));const {error}=await db.rpc('sm_submit_order',{p_id:id,p_contact:payload,p_items:items});if(error)throw error;cart={};persist();$('#view').innerHTML=`<section class="panel"><h1>${t('تم استلام طلب عرض السعر','Quotation request received')}</h1><p>${t('رقم الطلب','Request ID')}: ${esc(id)}</p><p>${t('سيُراجع الطلب قبل التواصل معك.','Your request will be reviewed before we contact you.')}</p></section>`;}catch(err){const el=$('#orderError');if(el)el.textContent=err.message;else toast(err.message)}finally{loading=false;if(button&&button.isConnected)button.disabled=false}});
$('#closeDialog').onclick=close;$('#language').onclick=()=>{lang=lang==='ar'?'en':'ar';write('sm-language',lang);close();render()};$('#query').oninput=()=>go('products');$('#category').onchange=e=>{filter=e.target.value;go('products')};$('#sort').onchange=()=>go('products');window.addEventListener('hashchange',render);
async function init(){if(db){try{const tables=Object.keys(SM_SEED);const values=await Promise.all(tables.map(list));tables.forEach((k,i)=>data[k]=values[i]);session=null;}catch(err){$('#view').innerHTML=`<p class="error">${esc(t('تعذر تحميل بيانات الموقع: ','Unable to load store: ')+err.message)}</p>`;return}}applyNewCatalog202612();render()}init();

let galleryCenter='',galleryIndex=0;
function showCenter(id){if(galleryCenter!==id)galleryIndex=0;galleryCenter=id;const c=data.sm_centers.find(x=>x.id===id);if(!c)return;const photos=(Array.isArray(c.gallery)?c.gallery:[]).filter(x=>safeURL(x));if(!photos.length&&c.image)photos.push(c.image);galleryIndex=Math.max(0,Math.min(galleryIndex,photos.length-1));open(field(c,'name'),`<div class="galleryTitle">${c.logo?`<img class="centerLogo" src="${esc(safeURL(c.logo))}" alt="">`:''}<h2>${esc(field(c,'name'))}</h2></div>${photos.length?`<img class="galleryMain" src="${esc(safeURL(photos[galleryIndex]))}" alt="${esc(field(c,'name'))}"><div class="galleryThumbs">${photos.map((url,i)=>`<button data-gallery-index="${i+1}" aria-label="${i+1}" class="${i===galleryIndex?'selected':''}"><img src="${esc(safeURL(url))}" alt=""></button>`).join('')}</div>`:`<p>${t('صور المركز ستضاف قريبًا.','Centre photos will be added soon.')}</p>`}`)}

function socialIcon(k){const classes={instagram:'fa-brands fa-instagram',facebook:'fa-brands fa-facebook-f',tiktok:'fa-brands fa-tiktok',youtube:'fa-brands fa-youtube',whatsapp:'fa-brands fa-whatsapp',website:'fa-solid fa-globe',catalog:'fa-solid fa-file-lines',location:'fa-solid fa-location-dot',phone:'fa-solid fa-phone'};return `<i class="brandIcon ${classes[k]||'fa-solid fa-link'}" aria-hidden="true"></i>`}
