(() => {
  const cfg = window.JO_CONFIG || {};
  const ready = cfg.SUPABASE_URL?.startsWith("https://") &&
    cfg.SUPABASE_ANON_KEY && !/YOUR_|PLACEHOLDER/i.test(cfg.SUPABASE_ANON_KEY);
  const db = ready && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  const $ = s => document.querySelector(s);
  const categories = [
    ["Shirts","👔"],["T-Shirts","👕"],["Trousers","👖"],["Joggers","🏃"],
    ["Hoodies","🧥"],["Jackets","🧥"],["Sweaters","🧶"],["Shoes","👟"],
    ["Tracksuits","🥋"],["Formal Wear","🤵"],["Accessories","🧢"],["Shorts","🩳"]
  ];
  let products=[], cart=JSON.parse(localStorage.getItem("jf_cart")||"[]"), selected=null;
  const money=n=>`${Number(n||0).toLocaleString()} ETB`;
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const toast=t=>{let x=document.createElement("div");x.textContent=t;x.style="position:fixed;z-index:99;bottom:20px;left:50%;transform:translateX(-50%);background:#062417;color:white;padding:13px 20px;border-radius:30px";document.body.append(x);setTimeout(()=>x.remove(),2600)};
  function persist(){localStorage.setItem("jf_cart",JSON.stringify(cart));renderCart()}
  function image(p){return p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="image-placeholder">👕</div>`}
  function renderCategories(){
    const html=categories.map(([n,ic])=>`<button class="category-card" data-category="${esc(n)}"><span class="cat-icon">${ic}</span>${esc(n)}</button>`).join("");
    $("#categoryGrid").innerHTML=html;
    $("#categoryGrid").querySelectorAll("button").forEach(b=>b.onclick=()=>{ $("#categoryFilter").value=b.dataset.category; renderProducts(); $("#shop").scrollIntoView({behavior:"smooth"});});
    $("#categoryFilter").innerHTML='<option value="">All categories</option>'+categories.map(([n])=>`<option>${esc(n)}</option>`).join("");
  }
  function renderProducts(){
    let list=[...products], q=$("#searchInput").value.trim().toLowerCase(), cat=$("#categoryFilter").value, sort=$("#sortFilter").value;
    if(q)list=list.filter(p=>(p.name+" "+p.category+" "+(p.description||"")).toLowerCase().includes(q));
    if(cat)list=list.filter(p=>p.category===cat);
    if(sort==="low")list.sort((a,b)=>a.price-b.price); else if(sort==="high")list.sort((a,b)=>b.price-a.price); else list.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    $("#productTotal").textContent=`${list.length} products`;
    $("#productGrid").innerHTML=list.length?list.map(p=>`<article class="product-card">
      <div class="product-image" data-detail="${p.id}">${image(p)}</div>
      <div class="product-info"><div class="product-meta">${esc(p.category)} · ${Number(p.stock)} in stock</div>
      <h3>${esc(p.name)}</h3><div class="price">${money(p.price)}</div>
      <div class="product-actions"><button data-order="${p.id}">Order Now</button><button data-cart="${p.id}">Add to Cart</button></div></div></article>`).join(""):`<p class="muted">${db?"No products yet. Please check back soon.":"Connect Supabase in config.js to load products."}</p>`;
    $("#productGrid").querySelectorAll("[data-detail]").forEach(b=>b.onclick=()=>showDetail(b.dataset.detail));
    $("#productGrid").querySelectorAll("[data-order]").forEach(b=>b.onclick=()=>showDetail(b.dataset.order,true));
    $("#productGrid").querySelectorAll("[data-cart]").forEach(b=>b.onclick=()=>showDetail(b.dataset.cart,false,true));
  }
  async function loadProducts(){
    if(!db){$("#productGrid").innerHTML='<p class="muted">Supabase is not configured. Add your Project URL and Publishable key in config.js.</p>';return}
    const {data,error}=await db.from("products").select("*").eq("is_active",true).order("created_at",{ascending:false});
    if(error){$("#productGrid").innerHTML=`<p class="form-message error">Could not load products: ${esc(error.message)}</p>`;return}
    products=data||[];renderProducts();
  }
  function showDetail(id,order=false,add=false){
    selected=products.find(p=>p.id===id); if(!selected)return;
    const p=selected, sizes=p.sizes?.length?p.sizes:["S","M","L","XL","XXL"], colors=p.colors?.length?p.colors:["Not specified"];
    $("#productDetail").innerHTML=`<div class="detail-layout"><div>${image(p)}</div><div><p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2><h3 class="price">${money(p.price)}</h3><p>${esc(p.description||"")}</p><p class="muted">Available stock: ${p.stock}</p>
      <form id="choiceForm" class="form"><label>Size<select name="size" required>${sizes.map(x=>`<option>${esc(x)}</option>`).join("")}</select></label>
      <label>Color<select name="color" required>${colors.map(x=>`<option>${esc(x)}</option>`).join("")}</select></label>
      <label>Quantity<input name="quantity" type="number" min="1" max="${Math.max(1,p.stock)}" value="1" required></label>
      <button class="btn full" type="submit">${add?"Add to Cart":order?"Continue to Order":"Add to Cart"}</button></form></div></div>`;
    $("#productDialog").showModal();
    $("#choiceForm").onsubmit=e=>{e.preventDefault();let fd=new FormData(e.currentTarget), item={product_id:p.id,name:p.name,price:Number(p.price),image_url:p.image_url,size:fd.get("size"),color:fd.get("color"),quantity:Number(fd.get("quantity"))};
      if(item.quantity>p.stock){toast("Not enough stock available.");return}
      if(order){cart=[item];persist();$("#productDialog").close();openCheckout()}
      else {let old=cart.find(x=>x.product_id===item.product_id&&x.size===item.size&&x.color===item.color);if(old)old.quantity+=item.quantity;else cart.push(item);persist();$("#productDialog").close();toast("Added to cart");}
    };
  }
  function renderCart(){
    $("#cartCount").textContent=cart.reduce((s,x)=>s+x.quantity,0);
    $("#cartItems").innerHTML=cart.length?cart.map((x,i)=>`<div class="cart-row">${x.image_url?`<img src="${esc(x.image_url)}">`:"👕"}<div class="grow"><b>${esc(x.name)}</b><div class="muted">${esc(x.size)} / ${esc(x.color)} · ${money(x.price)}</div><div class="qty"><button data-dec="${i}">−</button>${x.quantity}<button data-inc="${i}">+</button></div></div><button data-remove="${i}">Remove</button></div>`).join(""):'<p class="muted">Your cart is empty.</p>';
    const total=cart.reduce((s,x)=>s+x.price*x.quantity,0);$("#cartTotal").textContent=money(total);$("#checkoutTotal").textContent=money(total);
    $("#cartItems").querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{let x=cart[+b.dataset.dec];x.quantity--;if(x.quantity<1)cart.splice(+b.dataset.dec,1);persist()});
    $("#cartItems").querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{cart[+b.dataset.inc].quantity++;persist()});
    $("#cartItems").querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{cart.splice(+b.dataset.remove,1);persist()});
  }
  function openCheckout(){if(!cart.length){toast("Your cart is empty.");return}$("#checkoutTotal").textContent=money(cart.reduce((s,x)=>s+x.price*x.quantity,0));$("#checkoutDialog").showModal()}
  const receiptText={
    en:{title:"ORDER RECEIPT",status:"PENDING PAYMENT VERIFICATION",customer:"Customer",phone:"Phone",address:"Delivery address",payment:"Payment method",items:"Order items",total:"Total",thanks:"Thank you for choosing HUCCUU-BRAND!",success:"Your order has been submitted successfully.",note:"This confirms order submission, not payment approval.",print:"Print / Save as PDF"},
    om:{title:"RAGAA AJAAJIBAA",status:"MIRKANEESSI KAFFALTII EEGAMA JIRA",customer:"Maqaa maamilaa",phone:"Bilbila",address:"Teessoo geejjibaa",payment:"Mala kaffaltii",items:"Meeshaalee ajajaman",total:"Waliigala",thanks:"HUCCUU-BRAND filachuu keessaniif galatoomaa!",success:"Ajajni keessan milkaa’inaan galmaa’eera.",note:"Kun galmee ajajaa mirkaneessa; kaffaltiin mirkanaa'e jechuu miti.",print:"Maxxansi / PDF godhi"},
    am:{title:"የትዕዛዝ ደረሰኝ",status:"ክፍያ ማረጋገጫ በመጠባበቅ ላይ",customer:"የደንበኛ ስም",phone:"ስልክ",address:"የማድረሻ አድራሻ",payment:"የክፍያ ዘዴ",items:"የታዘዙ ዕቃዎች",total:"ጠቅላላ",thanks:"HUCCUU-BRANDን ስለመረጡ እናመሰግናለን!",success:"ትዕዛዝዎ በተሳካ ሁኔታ ተልኳል።",note:"ይህ የትዕዛዝ መላክን ያረጋግጣል፤ ክፍያ መጽደቁን አያረጋግጥም።",print:"አትም / PDF አስቀምጥ"}
  };
  function showReceipt(order,customer){
    const lang=localStorage.getItem("jf_lang")||"en", t=receiptText[lang]||receiptText.en;
    const lines=order.items.map(x=>`<tr><td>${esc(x.name)}<small>${esc(x.size)} / ${esc(x.color)} × ${x.quantity}</small></td><td>${money(x.price*x.quantity)}</td></tr>`).join("");
    const date=new Date().toLocaleString(lang==="om"?"om-ET":lang==="am"?"am-ET":"en-ET");
    $("#receiptContent").innerHTML=`<article class="receipt-paper"><h1>HUCCUU-<span>BRAND</span></h1><p class="receipt-tag">YOUR STYLE, YOUR IDENTITY.</p><h2>${t.title}</h2><p class="receipt-id">Order ID: ${String(order.order_no ?? 0).padStart(5,"0")}</p><p class="receipt-status">${t.status}</p><p><b>${t.customer}:</b> ${esc(customer.name)}</p><p><b>${t.phone}:</b> ${esc(customer.phone)}</p><p><b>${t.address}:</b> ${esc(customer.address)}</p><p><b>${t.payment}:</b> ${esc(customer.payment)}</p><p><b>Date:</b> ${esc(date)}</p><h3>${t.items}</h3><table><tbody>${lines}</tbody></table><div class="receipt-total"><span>${t.total}</span><b>${money(order.total)}</b></div><h3>${t.success}</h3><p>${t.thanks}</p><p class="receipt-sign">HUCCUU-BRAND</p><small>${t.note}</small></article>`;
    $("#printReceipt").textContent=t.print; $("#receiptDialog").showModal();
  }
  function printReceipt(){const paper=$("#receiptContent").innerHTML, w=window.open("","_blank","width=760,height=900");if(!w){toast("Allow pop-ups to print your receipt.");return;}w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>HUCCUU-BRAND Receipt</title><style>body{font:15px Arial;background:#f2f4f8;padding:24px}.receipt-paper{max-width:600px;margin:auto;background:#fff;padding:32px;border-top:8px solid #16a34a}.receipt-paper h1{font-size:30px}.receipt-paper h1 span{color:#e11d2e}.receipt-tag{color:#777;letter-spacing:2px;font-size:11px}.receipt-id{font-size:20px;color:#16a34a;font-weight:bold;overflow-wrap:anywhere}.receipt-status{font-weight:bold;color:#e11d2e}.receipt-paper table{width:100%;border-collapse:collapse}.receipt-paper td{padding:10px 4px;border-bottom:1px solid #ddd}.receipt-paper td:last-child{text-align:right}.receipt-paper small{display:block;color:#777;margin-top:4px}.receipt-total{display:flex;justify-content:space-between;padding:16px 0;font-size:20px;border-bottom:1px solid #ddd}.receipt-sign{font:italic 25px cursive;color:#16a34a}@media print{body{background:white;padding:0}}</style></head><body>${paper}<script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();}

  async function placeOrder(e){
    e.preventDefault();if(!db){toast("Supabase is not configured.");return}
    const form=e.currentTarget, btn=form.querySelector('[type="submit"]'), msg=$("#checkoutMessage");btn.disabled=true;msg.textContent="Submitting order…";msg.className="form-message";
    try{
      // Re-read prices and stock from Supabase immediately before order submission.
      const ids=[...new Set(cart.map(x=>x.product_id))];
      const {data:live,error:readErr}=await db.from("products").select("id,name,price,stock,is_active").in("id",ids);
      if(readErr)throw readErr;
      const verified=cart.map(x=>{let p=live.find(y=>y.id===x.product_id);if(!p||!p.is_active||p.stock<x.quantity)throw Error(`${x.name} is unavailable or has insufficient stock.`);return {...x,name:p.name,price:Number(p.price)}});
      const total=verified.reduce((s,x)=>s+x.price*x.quantity,0), fd=new FormData(form), proof=fd.get("payment_proof");let proofPath=null;
      const customer={name:fd.get("customer_name"),phone:fd.get("phone"),address:fd.get("address"),payment:fd.get("payment_method")};
      if(proof&&proof.size){
        if(!["image/jpeg","image/png","image/webp"].includes(proof.type)||proof.size>5*1024*1024)throw Error("Payment screenshot must be JPG, PNG or WEBP and under 5 MB.");
        proofPath=`${crypto.randomUUID()}-${proof.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
        const {error:upErr}=await db.storage.from("payment-proofs").upload(proofPath,proof,{contentType:proof.type,upsert:false});if(upErr)throw upErr;
      }
      const {data,error}=await db.from("orders").insert({customer_name:fd.get("customer_name"),phone:fd.get("phone"),address:fd.get("address"),payment_method:fd.get("payment_method"),payment_note:fd.get("payment_note")||"",payment_proof_path:proofPath,items:verified.map(x=>({product_id:x.product_id,name:x.name,price:x.price,size:x.size,color:x.color,quantity:x.quantity})),total,status:"pending"}).select("id,order_no").single();
      if(error)throw error;
      const receiptOrder={id:data.id,order_no:data.order_no,items:verified,total};
      cart=[];persist();form.reset();msg.textContent=`Order received! Your order number is ${String(data.order_no ?? 0).padStart(5,"0")}.`;msg.className="form-message";
      $("#checkoutDialog").close();showReceipt(receiptOrder,customer);toast("Order submitted successfully.");
    }catch(err){msg.textContent=err.message||"Could not submit order.";msg.className="form-message error"}
    finally{btn.disabled=false}
  }
  async function loadHero(){
    const hero=$("#home"), art=$("#heroArt");
    if(!hero||!art)return;
    if(!db)return;
    const {data:slides}=await db.from("hero_slides").select("id,image_url,sort_order").eq("is_active",true).order("sort_order",{ascending:true});
    let images=(slides||[]).map(x=>x.image_url).filter(Boolean);
    if(!images.length){const {data}=await db.from("site_settings").select("value").eq("key","hero_image_url").maybeSingle();if(data?.value)images=[data.value];}
    if(!images.length)return;
    let current=0;
    const show=()=>{
      const safeUrl=String(images[current]).replace(/["\\]/g,"");
      art.style.backgroundImage=`url("${safeUrl}")`;
      art.classList.add("has-hero-image");
      hero.classList.add("has-hero-slideshow");
      art.setAttribute("aria-label",`Fashion slide ${current+1} of ${images.length}`);
    };
    show();
    if(images.length>1)setInterval(()=>{current=(current+1)%images.length;show();},5000);
  }
  async function loadReviews(){
    if(!db)return;const {data,error}=await db.from("reviews").select("id,customer_name,rating,comment,created_at").eq("is_approved",true).order("created_at",{ascending:false}).limit(12);
    if(error)return;$("#reviewList").innerHTML=(data||[]).map(r=>`<article class="review-card"><b>${esc(r.customer_name)}</b><span class="review-stars">${"★".repeat(r.rating)}${"☆".repeat(5-r.rating)}</span><p>${esc(r.comment)}</p></article>`).join("")||'<p class="muted">Be the first to leave a review.</p>';
  }
  async function submitReview(e){e.preventDefault();const form=e.currentTarget,msg=$("#reviewMessage");if(!db){msg.textContent="Store connection is not configured.";return;}const fd=new FormData(form);const {error}=await db.from("reviews").insert({customer_name:fd.get("customer_name"),rating:Number(fd.get("rating")),comment:fd.get("comment"),is_approved:false});msg.textContent=error?error.message:"Thank you! Your review will appear after approval.";msg.className=error?"form-message error":"form-message";if(!error)form.reset();}
  async function submitCustomerMessage(e){
    e.preventDefault();const form=e.currentTarget,msg=$("#customerMessageStatus");
    if(!db){msg.textContent="Store connection is not configured. Please contact us by phone or WhatsApp.";msg.className="form-message error";return;}
    const fd=new FormData(form),button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="Sending…";msg.textContent="";
    try{
      const {error}=await db.from("customer_messages").insert({
        customer_name:String(fd.get("customer_name")).trim(),
        phone:String(fd.get("phone")).trim(),
        message:String(fd.get("message")).trim()
      });
      if(error)throw error;
      msg.textContent="Galatoomaa! Gaaffiin keessan ergameera. Deebii ilaaluuf maqaa fi bilbila keessan fayyadamaa.";
      msg.className="form-message";
      form.querySelector('[name="message"]').value="";
    }catch(err){msg.textContent=err?.message||"Could not send your message. Please try again.";msg.className="form-message error";}
    finally{button.disabled=false;button.textContent="Send message";}
  }
  async function checkCustomerReply(e){
    e.preventDefault();
    const form=e.currentTarget,msg=$("#customerReplyStatus"),fd=new FormData(form),button=form.querySelector('button[type="submit"]');
    if(!db){msg.textContent="Store connection is not configured.";msg.className="form-message error";return;}
    button.disabled=true;msg.textContent="Deebii barbaadaa...";msg.className="form-message";
    try{
      const {data,error}=await db.rpc("customer_check_replies",{
        p_customer_name:String(fd.get("customer_name")).trim(),
        p_phone:String(fd.get("phone")).replace(/[^0-9]/g,"")
      });
      if(error)throw error;
      const rows=Array.isArray(data)?data:[];
      if(!rows.length){msg.textContent="Maqaa fi bilbila kanaan ergaan hin argamne. Sirriitti galchaa.";return;}
      const replied=rows.filter(x=>x.admin_reply&&String(x.admin_reply).trim());
      if(!replied.length){msg.textContent="Gaaffiin keessan nu gaheera. Admin ammaaf deebii hin kennine.";return;}
      msg.innerHTML=replied.map(x=>`<div class="customer-reply-card"><b>Deebii HUCCUU-BRAND:</b><p>${esc(x.admin_reply)}</p><small>${new Date(x.replied_at||x.created_at).toLocaleString()}</small></div>`).join("");
      msg.className="form-message customer-reply-result";
    }catch(err){msg.textContent=err?.message||"Deebii argachuun hin danda'amne.";msg.className="form-message error";}
    finally{button.disabled=false;}
  }
  function setLang(lang){
    const dict={
      en:{home:"Home",shop:"Shop",categories:"Categories",contact:"Contact",delivery:"Delivery available",heroText:"Discover your next look with HUCCUU-BRAND.",shopNow:"Shop Now →"},
      om:{home:"Mana",shop:"Uffata",categories:"Gosa Uffataa",contact:"Nu Qunnamaa",delivery:"Geejibni ni jira",heroText:"Bifa uffannaa kee HUCCUU-BRAND waliin argadhu.",shopNow:"Amma Bitaa →"},
      am:{home:"መነሻ",shop:"ሱቅ",categories:"የልብስ ዓይነቶች",contact:"ያግኙን",delivery:"የዴሊቨሪ አገልግሎት አለ",heroText:"የሚያምር አለባበስዎን ከHUCCUU-BRAND ያግኙ።",shopNow:"አሁን ይግዙ →"}
    };document.querySelectorAll("[data-i18n]").forEach(el=>{let k=el.dataset.i18n;if(dict[lang]?.[k])el.textContent=dict[lang][k]});document.documentElement.lang=lang;localStorage.setItem("jf_lang",lang);
  }
  $("#year").textContent=new Date().getFullYear();renderCategories();renderCart();loadProducts();loadHero();loadReviews();$("#reviewForm").onsubmit=submitReview;
  const chatToggle=$("#customerChatToggle"),chatPanel=$("#customerChatPanel");
  function setCustomerChat(open){chatPanel.hidden=!open;chatToggle.setAttribute("aria-expanded",String(open));if(open)chatPanel.querySelector('input[name="customer_name"]').focus();}
  chatToggle.onclick=()=>setCustomerChat(chatPanel.hidden);$("#customerChatClose").onclick=()=>setCustomerChat(false);$("#customerMessageForm").onsubmit=submitCustomerMessage;$("#customerReplyForm").onsubmit=checkCustomerReply;
  $("#searchInput").oninput=renderProducts;$("#categoryFilter").onchange=renderProducts;$("#sortFilter").onchange=renderProducts;
  $("#cartToggle").onclick=()=>$("#cartDrawer").classList.add("open");$("#cartClose").onclick=()=>$("#cartDrawer").classList.remove("open");$("#overlay").onclick=()=>$("#cartDrawer").classList.remove("open");
  function updatePaymentAccounts(){
    const selectedMethod=$("#checkoutForm [name=payment_method]").value;
    document.querySelectorAll("[data-payment-account]").forEach(card=>{
      const active=card.dataset.paymentAccount===selectedMethod;
      card.classList.toggle("is-selected",active);card.classList.toggle("is-blurred",!active);
      card.setAttribute("aria-hidden",String(!active));
    });
    const panel=$("#paymentAccounts");if(panel)panel.classList.toggle("has-selection",["CBE","Awash","BoA","Telebirr"].includes(selectedMethod));
  }
  async function copyAccount(button){
    const value=button.dataset.copy;
    try{await navigator.clipboard.writeText(value)}catch(_){const input=document.createElement("textarea");input.value=value;document.body.append(input);input.select();document.execCommand("copy");input.remove();}
    button.textContent="✓ Copied";toast("Account number copied.");setTimeout(()=>button.textContent="📋 Copy",1800);
  }
  $("#checkoutForm [name=payment_method]").addEventListener("change",updatePaymentAccounts);
  document.querySelectorAll(".copy-account").forEach(button=>button.addEventListener("click",()=>copyAccount(button)));
  updatePaymentAccounts();
  $("#checkoutOpen").onclick=()=>{ $("#cartDrawer").classList.remove("open");openCheckout()};$("#checkoutForm").onsubmit=placeOrder;
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$("#"+b.dataset.close).close());
  $("#printReceipt").onclick=printReceipt;
  $("#language").value=localStorage.getItem("jf_lang")||"en";$("#language").onchange=e=>setLang(e.target.value);setLang($("#language").value);
})();
