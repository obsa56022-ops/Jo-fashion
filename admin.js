(() => {
 const c=window.JO_CONFIG||{},ready=c.SUPABASE_URL?.startsWith("https://")&&c.SUPABASE_ANON_KEY&&!/YOUR_|PLACEHOLDER/i.test(c.SUPABASE_ANON_KEY);
 const db=ready&&window.supabase?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
 const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
 let user=null,products=[];
 function message(id,t,error=false){$(id).textContent=t;$(id).className=error?"form-message error":"form-message"}
 async function check(){if(!db){message("#loginMessage","Configure the Supabase URL and Publishable key in config.js.",true);return}const {data}=await db.auth.getSession();if(data.session){user=data.session.user;await showDashboard()}}
 async function showDashboard(){$("#loginPanel").hidden=true;$("#dashboard").hidden=false;await loadProducts();await loadOrders();await loadHero();await loadReviews();await loadReception()}
 $("#loginForm").onsubmit=async e=>{e.preventDefault();if(!db)return check();let f=new FormData(e.currentTarget);let {data,error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error){message("#loginMessage",error.message,true);return}user=data.user;await showDashboard()};
 $("#logout").onclick=async()=>{await db.auth.signOut();location.reload()};
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));["products","orders","hero","reviews","reception"].forEach(t=>$("#"+t+"Tab").hidden=b.dataset.tab!==t);if(b.dataset.tab==="reception")loadReception()});
 async function loadProducts(){let {data,error}=await db.from("products").select("*").order("created_at",{ascending:false});if(error){message("#productMessage",error.message,true);return}products=data||[];$("#productList").innerHTML=products.map(p=>`<div class="admin-row"><div><b>${esc(p.name)}</b><small>${esc(p.category)} · ${Number(p.price).toLocaleString()} ETB · Stock ${p.stock}</small></div><button data-edit="${p.id}">Edit</button><button data-delete="${p.id}">Delete</button></div>`).join("")||"<p>No products yet.</p>";
 $("#productList").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));$("#productList").querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteProduct(b.dataset.delete))}
 function editProduct(id){let p=products.find(x=>x.id===id),f=$("#productForm");if(!p)return;for(let k of ["id","name","category","price","stock","description"])f.elements[k].value=p[k]??"";f.elements.sizes.value=(p.sizes||[]).join(",");f.elements.colors.value=(p.colors||[]).join(",");f.elements.is_active.checked=p.is_active;window.scrollTo({top:0,behavior:"smooth"})}
 async function deleteProduct(id){if(!confirm("Delete this product?"))return;let {error}=await db.from("products").delete().eq("id",id);if(error)alert(error.message);else loadProducts()}
 $("#resetProduct").onclick=()=>$("#productForm").reset();
 $("#productForm").onsubmit=async e=>{e.preventDefault();let f=e.currentTarget,d=new FormData(f),id=d.get("id"),image_url=products.find(p=>p.id===id)?.image_url||null,file=d.get("image");
 try{if(file&&file.size){if(file.size>6*1024*1024)throw Error("Image must be under 6 MB.");let path=`${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;let {error}=await db.storage.from("product-images").upload(path,file,{contentType:file.type});if(error)throw error;image_url=db.storage.from("product-images").getPublicUrl(path).data.publicUrl}
 let row={name:d.get("name"),category:d.get("category"),price:Number(d.get("price")),stock:Number(d.get("stock")),sizes:d.get("sizes").split(",").map(x=>x.trim()).filter(Boolean),colors:d.get("colors").split(",").map(x=>x.trim()).filter(Boolean),description:d.get("description"),image_url,is_active:d.get("is_active")==="on"};
 let res=id?await db.from("products").update(row).eq("id",id):await db.from("products").insert(row);if(res.error)throw res.error;message("#productMessage","Product saved successfully.");f.reset();await loadProducts();
 }catch(err){message("#productMessage",err.message,true)}};
 async function loadHero(){
  const {data,error}=await db.from("hero_slides").select("id,image_url,sort_order,created_at").order("sort_order",{ascending:true});
  if(error){message("#heroMessage","Run the latest supabase.sql first: "+error.message,true);return;}
  const slides=data||[];
  $("#heroPreview").innerHTML=slides.map((x,i)=>`<article class="hero-slide-admin"><img src="${esc(x.image_url)}" alt="Hero slide ${i+1}"><div><b>Slide ${i+1}</b><button type="button" data-slide-delete="${x.id}">Remove</button></div></article>`).join("")||'<p class="muted">No slides uploaded yet. Upload 10+ images to create an automatic slideshow.</p>';
  $("#heroPreview").querySelectorAll("[data-slide-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Remove this slide from the homepage?"))return;const {error}=await db.from("hero_slides").delete().eq("id",b.dataset.slideDelete);if(error)message("#heroMessage",error.message,true);else{message("#heroMessage","Slide removed.");loadHero();}});
 }
 $("#heroForm").onsubmit=async e=>{
  e.preventDefault();const files=[...new FormData(e.currentTarget).getAll("hero_images")].filter(f=>f&&f.size);
  try{
   if(!files.length)throw Error("Choose one or more images.");
   if(files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8*1024*1024))throw Error("Each image must be JPG, PNG or WEBP and under 8 MB.");
   const {count,error:countErr}=await db.from("hero_slides").select("id",{count:"exact",head:true});if(countErr)throw countErr;
   let order=count||0;
   for(const file of files){
    const path=`${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const {error:up}=await db.storage.from("hero-images").upload(path,file,{contentType:file.type,upsert:false});if(up)throw up;
    const url=db.storage.from("hero-images").getPublicUrl(path).data.publicUrl;
    const {error}=await db.from("hero_slides").insert({image_url:url,storage_path:path,sort_order:order++,is_active:true});if(error)throw error;
   }
   message("#heroMessage",`${files.length} image(s) uploaded. ${order} slide(s) are now in the slideshow.`);e.currentTarget.reset();await loadHero();
  }catch(err){const detail=err?.message||String(err);message("#heroMessage",`Hero upload failed: ${detail}. Check that the hero-images bucket and admin storage policies are installed, and that this signed-in account exists in public.admin_users.`,true)}
 };
 async function loadReviews(){const {data,error}=await db.from("reviews").select("*").order("created_at",{ascending:false});if(error){$("#adminReviews").innerHTML=`<p class="form-message error">${esc(error.message)}</p>`;return}$("#adminReviews").innerHTML=(data||[]).map(r=>`<article class="admin-row"><div><b>${esc(r.customer_name)} · ${"★".repeat(r.rating)}</b><small>${esc(r.comment)}</small><small>Status: ${r.is_approved?"Published":"Awaiting approval"}</small></div><button data-review-approve="${r.id}">${r.is_approved?"Hide":"Approve"}</button><button data-review-delete="${r.id}">Delete</button></article>`).join("")||"<p>No reviews yet.</p>";$("#adminReviews").querySelectorAll("[data-review-approve]").forEach(b=>b.onclick=async()=>{const r=data.find(x=>x.id===b.dataset.reviewApprove);const {error}=await db.from("reviews").update({is_approved:!r.is_approved}).eq("id",r.id);if(error)alert(error.message);else loadReviews()});$("#adminReviews").querySelectorAll("[data-review-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this review?"))return;const {error}=await db.from("reviews").delete().eq("id",b.dataset.reviewDelete);if(error)alert(error.message);else loadReviews()})}
 async function loadReception(){
  const box=$("#receptionList"); if(!box)return;
  const {data,error}=await db.from("customer_messages").select("*").order("created_at",{ascending:false});
  if(error){box.innerHTML=`<p class="form-message error">${esc(error.message)}</p>`;return;}
  box.innerHTML=(data||[]).map(m=>{
   const reply=m.admin_reply?`<p><b>Reply:</b> ${esc(m.admin_reply)}</p>`:`<p class="muted">Not replied yet.</p>`;
   return `<article class="admin-order"><b>${esc(m.customer_name)} · ${esc(m.message_type||"Message")}</b><p>${esc(m.phone)} · ${new Date(m.created_at).toLocaleString()}</p><p>${esc(m.message)}</p>${reply}<form class="reception-reply" data-message-id="${m.id}"><label>Reply<textarea name="admin_reply" rows="3" required>${esc(m.admin_reply||"")}</textarea></label><button class="btn" type="submit">Save reply</button></form></article>`;
  }).join("")||"<p>No customer messages yet.</p>";
  box.querySelectorAll(".reception-reply").forEach(f=>f.onsubmit=async e=>{e.preventDefault();const replyText=new FormData(f).get("admin_reply");const {error}=await db.from("customer_messages").update({admin_reply:replyText,replied_at:new Date().toISOString()}).eq("id",f.dataset.messageId);if(error)alert(error.message);else loadReception();});
 }
 async function loadOrders(){let {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false});if(error){$("#ordersList").innerHTML=`<p class="form-message error">${esc(error.message)}</p>`;return}
 $("#ordersList").innerHTML=(data||[]).map(o=>{const orderLabel=String(o.order_no??0).padStart(5,"0");const items=Array.isArray(o.items)?o.items:[];const itemRows=items.map(item=>`<li><b>${esc(item.name||"Product")}</b> — ${esc(item.size||"-")} / ${esc(item.color||"-")} · Qty ${Number(item.quantity||0)} · ${Number(item.price||0).toLocaleString()} ETB each</li>`).join("");return `<article class="admin-order"><b>Order ${orderLabel}</b><p>${esc(o.customer_name)} · ${esc(o.phone)} · ${esc(o.address)}</p><p>${esc(o.payment_method)} · <b>${Number(o.total).toLocaleString()} ETB</b> · ${new Date(o.created_at).toLocaleString()}</p><h4>Ordered items</h4><ul class="admin-order-items">${itemRows||"<li>Item details unavailable</li>"}</ul>${o.payment_proof_path?`<button data-proof="${esc(o.payment_proof_path)}">View payment proof</button>`:"<p>No payment proof attached.</p>"}<div class="order-actions"><select data-status="${o.id}">${["pending","confirmed","paid","rejected","completed"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select><button data-save="${o.id}">Update status</button></div></article>`}).join("")||"<p>No orders yet.</p>";
 $("#ordersList").querySelectorAll("[data-save]").forEach(b=>b.onclick=async()=>{let status=$(`[data-status="${b.dataset.save}"]`).value;let {error}=await db.from("orders").update({status}).eq("id",b.dataset.save);if(error)alert(error.message);else loadOrders()});
 $("#ordersList").querySelectorAll("[data-proof]").forEach(b=>b.onclick=async()=>{let {data,error}=await db.storage.from("payment-proofs").createSignedUrl(b.dataset.proof,300);if(error)alert(error.message);else window.open(data.signedUrl,"_blank","noopener")});
 }
 check();
})();