

const L=[["Point Chevalier","7am – 3pm","1210 Great North Road, Point Chev, Auckland 1022",""],["Ponsonby","7am – 3pm","108 Ponsonby Road, Grey Lynn, Auckland 1011",""],["Belmont","7am – 3pm","43 Eversleigh Road, Auckland 0622",""],["Britomart","7am – 4pm","13 Galway Street, Auckland 1010","Kitchen open 7am–2pm. <a href='https://daily-bread.resos.com/booking' target='_blank' rel='noopener'>Book the banquet table</a> · <a href='mailto:hello@dailybread.co.nz'>Venue hire enquiries</a>"],["New Lynn","7am – 3pm","34D Portage Road, New Lynn, Auckland 0600","À la carte kitchen open Wed–Sun, 8am–2pm."],["Federal St","7am – 2.30pm, Mon–Fri","33 Federal St, CBD, Auckland 1010",""],["Newmarket","7.30am – 3pm (8am weekends)","8/10 Morrow St, Newmarket, Auckland 1023",""],["Botany","7.30am – 3pm","280 Botany Road, Golflands, Auckland 2013","Inside Kings Plant Barn. Kitchen open Wed–Sun, 8am–2pm."],["Stonefields","8.30am – 3pm","86 Lunn Ave, Mount Wellington, Auckland 1072","Inside Kings Plant Barn. Kitchen open Wed–Sun, 8.30am–2pm."],["Takapuna","8.30am – 3pm","11 Porana Road, Wairau Valley, Auckland 0627","Inside Kings Plant Barn."]];
let cart={},cat="All",cur="b",sq="";
const lookup=document.getElementById("lookup"), query=document.getElementById("q"), suggestions=document.getElementById("suggestions"), lookupToggle=document.getElementById("lookup-toggle");
function searchText(value){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()}
function matchesQuery(p,term){
 const detail=D[p[0]]||{};
 const content=searchText([p[0],p[2],...(detail.d||[]),detail.g||""].join(" ").replace(/<[^>]*>/g," "));
 return searchText(term).split(/\s+/).every(word=>content.includes(word));
}
function searchRank(product,term){
 const name=searchText(product[0]), words=searchText(term).split(/\s+/);
 if(name===searchText(term))return 0;
 if(words.every(w=>name.includes(w)))return 1;
 return 2;
}
function suggest(){
 const term=searchText(query.value);
 suggestions.replaceChildren();
 suggestions.hidden=!term;
 if(!term)return;
 const matches=P.map(([name,price,category],i)=>({name,category,i})).filter(p=>matchesQuery(P[p.i],term)).sort((a,b)=>searchRank(P[a.i],term)-searchRank(P[b.i],term)).slice(0,6);
 for(const match of matches){const link=document.createElement("a");link.href="#p-"+match.i;const source=D[match.name]?.im?.[0];
 if(source){const photo=document.createElement("img");photo.src=source;photo.alt="";photo.width=48;photo.height=48;link.append(photo)}
 link.append(document.createTextNode(match.name));suggestions.append(link)}
 const all=document.createElement("a");all.href="#search?"+new URLSearchParams({q:query.value.trim()});all.textContent="See all results for “"+query.value.trim()+"”";suggestions.append(all);
 if(!matches.length){const message=document.createElement("p");message.textContent="No matching products.";message.setAttribute("role","status");suggestions.append(message)}
}
function closeLookup(){suggestions.hidden=true;lookup.classList.remove("open");lookupToggle.setAttribute("aria-expanded","false")}
lookupToggle.onclick=()=>{if(lookup.classList.contains("open"))return closeLookup();lookup.classList.add("open");lookupToggle.setAttribute("aria-expanded","true");query.focus();suggest()};
query.oninput=suggest;query.onfocus=suggest;
lookup.addEventListener("keydown",e=>{
 const links=[...suggestions.querySelectorAll("a")],index=links.indexOf(document.activeElement);
 if(e.key==="Escape"){const mobile=lookup.classList.contains("open");(mobile?lookupToggle:query).focus();closeLookup();return}
 if(suggestions.hidden||!links.length)return;
 if(e.key==="Enter"&&e.target===query){e.preventDefault();links[links.length-1].click()}
 if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const next=e.key==="ArrowDown"?(index+1)%links.length:(index<=0?links.length-1:index-1);links[next].focus()}
});
suggestions.addEventListener("click",e=>{if(e.target.closest("a")){query.value="";closeLookup()}});
document.addEventListener("pointerdown",e=>{if(!lookup.contains(e.target))closeLookup()});
lookup.addEventListener("focusout",e=>{if(!lookup.contains(e.relatedTarget))closeLookup()});
window.addEventListener("hashchange",closeLookup);

const X="butter +1 · jam +2 · Orphans marmite +2";
const T=["Toasted & toppings",[["Sourdough toast, two slices","","5",X],["Croissant","","6.5",X],["Cheese bun","","6",X]]];
const CH=["Hot chips","Confit garlic aioli","12"];
const BB=["Breakfast bun",[["Fried egg, American cheese, hash brown","Aioli, our HP sauce","17","bacon (ask in store for price) · pork & fennel sausage patty +6"],["Feta & black pepper omelette","Silverbeet, aioli, tamarillo & chilli jam","18","bacon (ask in store for price)"]]];
const AC=["À la carte",[["Eggs on Pioneer sourdough","Poached, scrambled or fried","17"],["Daily Bread cacao muesli","Caramelised pineapple, sweetened ricotta, seeds","19"],["Mushroom shakshuka","Leek, crème fraîche, egg, pickled mushroom, garlic pangrattato","27"],["Daily benny","Poached eggs, silverbeet, crispy polenta, chipotle hollandaise, parmesan","28","bacon (ask in store for price)"],["Baker’s breakfast","Two eggs, bacon, pork sausage patty, hash brown, silverbeet, tamarillo & chilli jam","32"],["Cubano sammie","Roast pork belly, leg ham, courgette pickles, cheese, habanero mustard, chilli fried egg","24"],CH]];
const EG=["À la carte",[["Eggs on sourdough","Poached, scrambled or fried","17"],CH]];
const AO=["Extras ordered separately",[["Hash brown","","5"],["Bacon","","Ask in store"],["Pork & fennel sausage patty","","8"],["Silverbeet, garlic & chilli","","6"],["Egg","","4"],["Chipotle hollandaise","","4"],["Tamarillo & chilli jam","","4"]]];
const RC=["Rotisserie chicken",[["Hot bird roll","Rubbed rotisserie chicken, chopped salad, DB hot sauce & aioli on a buttered long roll","23"],["Roast chicken roll","Rubbed rotisserie chicken, dirty white gravy & aioli on a buttered long roll","21"],["¼ piece chicken salad","Rubbed rotisserie chicken with choice of seasonal salads & DB hot sauce","24"],["½ rotisserie chicken to takeaway","With DB hot sauce & 2 long rolls","30","roasted pineapple hot sauce +2"]]];
const TS=["Toasties & hot sandwiches",[["Sweetcorn toastie","Cheese & habanero mustard on sourdough","18"],["Reuben toastie","Corned beef, sauerkraut & cheese on Caraway tin loaf","19"],["Mushroom toastie","Swiss mushrooms, confit garlic, truffle oil & parmesan on sourdough","18"],["Bacon toastie","Bacon, cheese & caramelised onion relish on sourdough with maple chipotle glaze","18"]]];
const M={b:{n:"Botany & Stonefields",k:"Kitchen open Wed–Sun · Botany 8am–2pm · Stonefields 8.30am–2pm",s:[T,BB,AC,AO,TS]},l:{n:"New Lynn",k:"Reduced menu · Kitchen open Wed–Sun, 8am–2pm",s:[T,EG,BB,AO,TS]},r:{n:"Britomart",k:"Kitchen open 7am–2pm",s:[T,BB,AC,AO,RC,TS]}};
function menu(){$("#mtabs").innerHTML=Object.keys(M).map(k=>`<button class="chip ${k==cur?"on":""}" onclick="cur='${k}';menu()">${M[k].n}</button>`).join("");$("#mkt").textContent=M[cur].k;
$("#mbody").innerHTML='<div class="cols">'+M[cur].s.map(s=>`<div class="ms"><div class="eyebrow">${s[0]}</div>`+s[1].map(i=>`<div class="mi"><div><strong>${i[0]}</strong>${i[1]?`<br><span>${i[1]}</span>`:""}${i[3]?`<br><span>Add ${i[3]}</span>`:""}</div><span>${/^\d/.test(i[2])?"$"+i[2]:i[2]}</span></div>`).join("")+"</div>").join("")+"</div>"}
const $=s=>document.querySelector(s),f=n=>"$"+n.toFixed(2);
function optionLabel(d){
 const first=d?.o?.[0]?.[0] || "";
 if (/^(box of|6 pack)/i.test(first)) return "box size";
 if (first==="Whole") return "slicing";
 if (first.toLowerCase()==="whole beans") return "coffee grind";
 if (first==="One slice") return "portion";
 if (["Peach and ginger","Strawberry & cream"].includes(first)) return "flavour";
 if (first==="Mix of eight") return "pastry selection";
 if(first==="Single") return "pack size";
 if(first.startsWith("$")) return "gift value";
 return "";
}
function card(p,i){const d=D[p[0]],o=p[3]=="s"||p[3]=="t",pr=p[3]=="s"?f(p[1])+" · Sold out":p[3]=="t"?"Price TBC":(p[3]=="f"?"From ":"")+f(p[1]);return `<div class="card"><a href="#p-${i}" style="text-decoration:none"><div class="img ${d?"has":""} ${p[0]==="Mixed pastry box"?"pastry-box-frame":p[0]==="Baguette"?"baguette-frame":""}">${d?`<img src="${d.im[0]}" alt="">`:p[0][0]}</div><h3>${p[0]}</h3></a><div class="row"><span>${p[2]}</span><span>${pr}</span></div>${o?`<button class="add" disabled style="opacity:.4;cursor:default">Unavailable</button>`:(p[3]=="f"||(d&&(d.pick||d.o)))?`<a class="add" href="#p-${i}">${optionLabel(d)?'Choose '+optionLabel(d):'View product'}</a>`:`<button class="add" onclick="add(${i})">Add to cart</button>`}</div>`}
const collections={"shop":"All","shop-sourdough":"Sourdough","shop-pastry":"Pastry","shop-boxes":"Boxes & gifts","shop-bread":"Bread","shop-christmas":"Christmas","shop-drinks":"Drinks","shop-deli":"Deli","shop-retail":"Retail"};
function inCollection(p, category){
 if(category==="Boxes & gifts")return /box|gift card|mug|tote/i.test(p[0]);
 if(category==="Sourdough")return p[2]==="Bread" && /sourdough/i.test(p[0]);
 return category==="All" || p[2]===category;
}
function relatedProducts(index){
 const item=P[index];
 const others=P.map((p,i)=>({p,i})).filter(({p,i})=>i!==index && p[3]!=="s" && p[3]!=="t");
 const score=p=>(p[2]===item[2]?2:0)+(/box/i.test(item[0])&&/box/i.test(p[0])?1:0);
 $("#related").innerHTML=others.sort((a,b)=>score(b.p)-score(a.p)).slice(0,3).map(({p,i})=>card(p,i)).join("");
}
// Keep catalogue indices stable for product URLs and cart lines.
const featuredShopProducts = [
  "Pioneer sourdough",
  "Mixed pastry box",
  "Traditional strawberry mince tarts",
  "Croissant",
];
const featuredRank = name => {
  const index = featuredShopProducts.indexOf(name);
  return index < 0 ? featuredShopProducts.length : index;
};
const shelfOrder = ["Bread", "Pastry", "Christmas", "Deli", "Drinks", "Retail"];

function visibleProducts() {
  return P.map((_, index) => index)
    .filter(i => inCollection(P[i], cat) && (!sq || matchesQuery(P[i], sq)))
    .sort((a, b) => {
      const relevance = sq ? searchRank(P[a], sq) - searchRank(P[b], sq) : 0;
      const shelf = shelfOrder.indexOf(P[a][2]) - shelfOrder.indexOf(P[b][2]);
      const featured = cat === "All" && !sq ? featuredRank(P[a][0]) - featuredRank(P[b][0]) : 0;
      return relevance || featured || shelf || P[a][0].localeCompare(P[b][0], "en-NZ");
    });
}
function shop(){$("#filters").innerHTML=(sq?`<button class="chip on" onclick="location.hash='shop'">Search: ${sq.replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";")} ✕</button>`:"")+Object.keys(collections).map(route=>[route,collections[route]]).map(([route,c])=>`<a class="chip ${c===cat?"on":""}" href="#${route}">${c}</a>`).join("");
$("#products").innerHTML=visibleProducts().map(i=>card(P[i],i)).join("")||(sq?'<p class="lead" style="grid-column:1/-1">No products match your search.</p>':'<p class="lead" style="grid-column:1/-1">Items coming soon. For catering, email <a href="mailto:orders@dailybread.co.nz">orders@dailybread.co.nz</a>.</p>')}
let gi=0;
function info(i,o){const d=D[P[i][0]];return d&&d.o?{label:d.o[o][0],price:d.o[o][1]}:{label:"",price:P[i][1]}}
function add(i,o=0,q=1){const k=i+"_"+o;cart[k]=(cart[k]||0)+q;draw();showCartNotice(q+" × "+P[i][0]+(info(i,o).label?" · "+info(i,o).label:""))}
function editVariant(button,key){
 const [index,current]=key.split("_").map(Number);
 const options=D[P[index][0]].o;
 const form=document.createElement("form"), select=document.createElement("select");
 select.setAttribute("aria-label","Option for "+P[index][0]);
 options.forEach(([label,price],i)=>select.add(new Option(label+" · "+f(price),i,false,i===current)));
 const save=document.createElement("button"), cancel=document.createElement("button");
 save.textContent="Save";cancel.textContent="Cancel";cancel.type="button";
 form.className="cart-variant-form";form.append(select,save,cancel);
 button.after(form);button.hidden=true;select.focus();
 cancel.onclick=()=>{form.remove();button.hidden=false;button.focus()};
 form.onsubmit=e=>{
   e.preventDefault();const next=index+"_"+select.value;
   if(next!==key){cart[next]=(cart[next]||0)+cart[key];delete cart[key]}
   draw();
 };
}
function adjust(key,delta){if(!cart[key])return;cart[key]+=delta;cart[key]=Math.max(1,cart[key]);draw()}
document.querySelector(".methods").onchange=e=>document.querySelectorAll("[data-method]").forEach(panel=>panel.hidden=panel.dataset.method!==e.target.value);
document.querySelector(".methods").addEventListener("change",()=>draw());
const deliveryZones=[
 ["Neighbouring",7,"1011 1021 1022 1024 1025 1026 0622"],
 ["Central",12,"1010 1023 1042 1041 1050 1052 1071 1051 1060 1061 1072 0600 0602 0610 0612 0620 0629 0626 0627 0624"],
 ["West",17,"0604 0616 0618 0814"]];
function findDeliveryZone(postcode) {
  return deliveryZones.find(([, , postcodes]) => postcodes.split(" ").includes(postcode));
}
let checkedPostcode="";
function cartMethod() {
 const lines = Object.keys(cart);
 if (lines.length && lines.every(key => D[P[parseInt(key, 10)][0]]?.digital)) return "digital";
 return document.querySelector("[name=method]:checked").value;
}
function updateEstimate(total){
 const method=cartMethod();
 $(".methods").hidden=method==="digital";
 document.querySelectorAll("[data-method]").forEach(panel=>panel.hidden=panel.dataset.method!==method);
 const zone=findDeliveryZone(checkedPostcode);
 const amount=zone && total>120?0:zone?.[1];
 const locationName=window.savedBakeryName?.()||"";
 $("#subtotal-label").textContent=method==="digital"?"Gift card total":method==="pickup"?(locationName?"Total for "+locationName+" pickup":"Total for store pickup"):method==="shipping"?"Nationwide shipping subtotal":"Local delivery subtotal";
 const priced=method==="local" && zone && total>=25;
 $("#delivery-cost").innerHTML=priced?`<div class="sheet-sub"><span>Local delivery</span><span>${f(amount)}</span></div><div class="sheet-sub"><strong>Estimated total</strong><strong>${f(total+amount)}</strong></div>`:"";
 $("#tax-note").textContent=method==="digital"?"Gift card by email.":method==="pickup"?"Tax included. Free store pickup.":priced?"Tax included.":method==="local"?"Tax included. Check your postcode for delivery.":"Tax included. Shipping calculated at checkout.";
 $("#notes-label").textContent=method==="pickup"?"Pickup notes":"Order notes";
 $(".sheet-foot textarea").placeholder=method==="pickup"?"Add pickup instructions":"Add delivery instructions";
}
function deliveryQuote(total){
 const zone=findDeliveryZone(checkedPostcode);
 return !zone?"Outside the published local zones. See nationwide shipping.":zone[0]+" delivery · "+(total>120?"Free":f(zone[1]))+(total<25?" · $25 minimum order":"");
}
document.querySelector("#postcode-form").onsubmit=e=>{e.preventDefault();checkedPostcode=e.target.querySelector("input").value;draw()};
document.querySelector("#postcode-form input").oninput = event => {
  const input = event.target;
  checkedPostcode = input.validity.valid ? input.value : "";
  draw();
};
const added=document.querySelector("#added");
function showCartNotice(name){added.hidden=false;added.querySelector("span").textContent=name+" added to cart."}
added.querySelector("button").onclick=()=>added.hidden=true;
window.addEventListener("hashchange",()=>added.hidden=true);

function rm(k){delete cart[k];draw()}
function draw(){let t=0,n=0;$("#items").innerHTML=Object.keys(cart).map(k=>{const[i,o]=k.split("_"),x=info(i,+o);t+=x.price*cart[k];n+=cart[k];const photo=D[P[i][0]]?.im?.[0];return `<div class="ci"><div class="cart-photo">${photo?`<img src="${photo}" alt="">`:""}</div><div class="cart-product"><strong>${P[i][0]}</strong>${x.label?`<small>${x.label} ${D[P[i][0]]?.o?.length>1?`<button class="variant-edit" type="button" onclick="editVariant(this,'${k}')">Edit</button>`:""}</small>`:""}<button onclick="rm('${k}')" class="remove-item" aria-label="Remove ${P[i][0]} from cart" title="Remove from cart"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/></svg></button></div><div class="sheet-qty"><button ${cart[k]===1?"disabled":""} aria-label="Decrease quantity" onclick="adjust('${k}',-1)">−</button><span>${cart[k]}</span><button aria-label="Increase quantity" onclick="adjust('${k}',1)">+</button></div><strong class="line-price">${f(x.price*cart[k])}</strong></div>`}).join("")||'<div class="cart-empty"><p>Your cart is empty.</p><a href="#shop" onclick="drawer(0)">Explore the shop →</a></div>';$("#cart-options").hidden=!n;updateEstimate(t);$("#n").textContent=n;$("#tot").textContent=f(t);$("#postcode-result").textContent=checkedPostcode?deliveryQuote(t):"";$("#fd").textContent="Local delivery from $7. Minimum order $25. Free over $120."}
function browseLinks(index) {
 const results = visibleProducts();
 const pos = results.indexOf(index);
 const back = sq ? "search?"+new URLSearchParams({q:sq}).toString() : Object.keys(collections).find(key=>collections[key]===cat)||"shop";
 const links = [`<a class="back" href="#${back}">${sq?"Search results":cat==="All"?"Back to shop":cat}</a>`];
 if(pos>0) links.push(`<a class="back adjacent-product" href="#p-${results[pos-1]}">Previous product</a>`);
 if(pos>=0 && pos+1<results.length) links.push(`<a class="back adjacent-product" href="#p-${results[pos+1]}">Next product</a>`);
 return links.join("");
}
function pdraw(i,o,q){const p=P[i],d=D[p[0]],x=info(i,o),so=p[3]=="s",tbc=x.price==null||p[3]=="t",im=d?(d.og?(d.im[o]||d.im[0]):(d.im[gi]||d.im[0])):null;
$("#pd").innerHTML=`<div class="product-navigation${p[0]==="Mixed pastry box"?" pastry-box-navigation":""}">${browseLinks(i)}</div><div class="cols pdg"><div>${im?`<img class="pim" src="${im}" alt="${p[0]}">${d&&!d.og&&d.im.length>1?`<div class="th">${d.im.map((s,j)=>`<img src="${s}" class="${j==gi?"on":""}" onclick="gi=${j};pdraw(${i},${o},${q})">`).join("")}</div>`:""}`:`<div class="phb" style="aspect-ratio:4/5">${p[0]}</div>`}</div><div><h2>${p[0]}</h2><p class="pp">${so?f(x.price)+" · Sold out":tbc?"Price TBC":(p[3]=="f"&&!d?"From ":"")+f(x.price)}</p><p class="tx">Tax included.</p><div class="eyebrow">Quantity:</div><div class="qty"><button onclick="pdraw(${i},${o},Math.max(1,${q}-1))">−</button><span>${q}</span><button onclick="pdraw(${i},${o},${q}+1)">+</button></div>${d&&d.o?`<label class="variant-label">${optionLabel(d)||"Selection"}<select onchange="pdraw(${i},+this.value,${q})">${d.o.map((a,j)=>`<option value="${j}" ${j==o?"selected":""}>${a[0]} · ${a[1]==null?"Price TBC":f(a[1])}</option>`).join("")}</select></label>`:""}${d?.o?.some(([name])=>name==="Toast slice")?"<small>Sandwich slices are thinner. Toast slices are thicker.</small>":""}<button class="pill" ${so||tbc?"disabled style='opacity:.4;cursor:default'":`onclick="add(${i},${o},${q})"`}>Add to cart</button>${d?.digital?"":'<div id="product-pickup"></div>'}${d?d.d.map(s=>`<p>${s}</p>`).join("")+(d.g?`<p class="ing">${d.g}</p>`:"")+(d.x||[]).map(s=>`<p>${s}</p>`).join("")+(d.dl?`<p>Check your delivery eligibility <a href="https://dailybread.co.nz/pages/delivery" target="_blank" rel="noopener">HERE</a> before you check out.</p>`:""):""}</div></div>`;window.mountPickup?.()}
function drawer(o){if(o)location.hash="cart"}
function route(){let h=(location.hash||"#home").slice(1);if(h.startsWith("search?")){sq=new URLSearchParams(h.slice(7)).get("q")||"";cat="All";shop();h="shop"}else if(Object.hasOwn(collections,h)){sq="";cat=collections[h];shop();h="shop"}if(/^p-\d+$/.test(h)&&P[+h.slice(2)]){const lastProduct=$("#cart-return");lastProduct.href="#"+h;lastProduct.textContent="← Back to "+P[+h.slice(2)][0];lastProduct.hidden=false;gi=0;relatedProducts(+h.slice(2));pdraw(+h.slice(2),0,1);h="product"}const v=document.getElementById("v-"+h)?h:"home";
document.querySelectorAll(".view").forEach(e=>e.classList.toggle("on",e.id=="v-"+v));
document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("on",a.hash=="#"+v));scrollTo(0,0);drawer(0)}
$("#feat").innerHTML=["Mixed pastry box","Kibbled Rye","Cardamom morning bun","Rēwena sourdough"].map(n=>P.findIndex(p=>p[0]==n)).map(i=>card(P[i],i)).join("");
const bakeryMenus = {Britomart:"r", "New Lynn":"l", Botany:"b", Stonefields:"b"};
function renderFooterLocations(){
 const node=document.querySelector('#footer-locations');
 if(!node)return;
 node.innerHTML=L.map(([name,hours,address])=>`<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address+", New Zealand")}" target="_blank" rel="noopener"><strong>${name}</strong><span>${address}</span><span>${hours}</span></a>`).join("");
}
renderFooterLocations();
function renderLocations(now = new Date()) {
  const weekday = new Intl.DateTimeFormat("en-NZ", {weekday:"short", timeZone:"Pacific/Auckland"}).format(now);
  const localDay=new Date(new Intl.DateTimeFormat("sv-SE",{timeZone:"Pacific/Auckland"}).format(now)+"T00:00:00Z");
  const weekend = weekday === "Sat" || weekday === "Sun";
  $("#locs").innerHTML = L.map(([name, hours, address, note]) => {
    let today = hours.split(/,| \(/)[0];
    if (weekend && name === "Federal St") today = "Closed";
    if (weekend && name === "Newmarket") today = "8am – 3pm";
    if(!permitsPickup(name,localDay)) today="Closed";
    const menuKey = bakeryMenus[name];
    const destination = encodeURIComponent(address + ", New Zealand");
    return `<article class="bakery-location"><h3>${name}</h3><strong>Today · ${today}</strong>
      <address>${address}</address>${note ? `<p>${note}</p>` : ""}
      <div class="location-actions"><a href="https://www.google.com/maps/dir/?api=1&destination=${destination}" target="_blank" rel="noopener" aria-label="Directions to ${name}">Directions</a>
      ${menuKey ? `<a href="#menu" onclick="cur='${menuKey}';menu()" aria-label="View the ${name} menu">View menu</a>` : ""}</div></article>`;
  }).join("");
}
renderLocations();
window.addEventListener("hashchange", () => { if(location.hash === "#locations") renderLocations(); });
document.addEventListener("visibilitychange", () => { if(!document.hidden) renderLocations(); });
const F=[["Delivery",[["Do you take delivery time requests?","No. We don’t offer delivery time slots for online orders. If you’d like your order early, or at a specific time, choose pick-up from one of our stores at checkout."],["What areas do you deliver?","Local delivery is available across a large area of Tāmaki Makaurau, with an overnight courier option for anywhere we can’t reach. See <a href='#delivery'>delivery &amp; pick-up</a> for details."],["Which days do you deliver?","Every day, with a 3-day minimum notice period. Place your order online before 12pm, three days ahead, for delivery on your chosen date. Over the festive season we ask for a little extra notice."],["When can I expect my delivery?","Between 8am and 1pm for local delivery. If it hasn’t arrived by 1pm on your chosen date, email <a href='mailto:orders@dailybread.co.nz'>orders@dailybread.co.nz</a>."],["What if I won’t be home?","We’ll still deliver. Leave a note at checkout, or we’ll leave your order in a safe place with an email alert to say it’s arrived."],["Can I arrange a large order for corporate gifts?","Absolutely. We can arrange individually bagged orders for pick-up and delivery. Email <a href='mailto:hello@dailybread.co.nz'>hello@dailybread.co.nz</a> with your vision."]]],["Pick up",[["Is it possible to pick up in store?","Yes. You can pick up from all of our stores from 8am onwards."],["Can I pick up before 8am?","8am pick-up is so we can be sure all orders are ready when you arrive. We may be able to have orders ready by 7am. Email <a href='mailto:orders@dailybread.co.nz'>orders@dailybread.co.nz</a> to see what we can arrange."]]],["Ordering",[["What are the order cut-off times?","Bakery shop orders close at noon, three days ahead. Catering uses a separate ordering system with a 2pm cutoff and at least 72 hours’ notice."],["Are all your products listed online?","Not quite. We’re adding more of our everyday items to the online shop. Delicate items that don’t pack or travel well aren’t available online. Get in touch if you have a specific request."],["Why are some products sold out?","It means we’re between batches and making more soon. Email us if you’re after something in particular."],["Can I edit my order?","Email <a href='mailto:orders@dailybread.co.nz'>orders@dailybread.co.nz</a> with all the changes, by 12pm the day before your delivery date, and always include your 5-digit order number."],["What is your cancellation policy?","To cancel, notify us before 12pm the day prior. If adequate notice isn’t given, you’ll be charged 50% of your order value."]]],["General",[["Can I get my bread sliced?","Yes. Choose whole, toast or sandwich slice from the drop-down menu."],["How fresh is your bread and pastry?","Very. Your bread and pastries come out of the oven the morning they’re sent out from our bakery."],["Can I buy a gift voucher?","Gift vouchers are available online and in stores. For a physical card, email <a href='mailto:orders@dailybread.co.nz'>orders@dailybread.co.nz</a> with your order number and collect it at your nearest store."],["Do your products contain folic acid?","White wheat flour used in bread making is now required by law to be fortified. Smaller grain producers, such as whole wheat and rye flour, don’t have this requirement."]]]];
function faq(){$("#faqb").innerHTML=F.map(s=>`<div class="ms"><div class="eyebrow">${s[0]}</div>`+s[1].map(q=>`<details><summary>${q[0]}</summary><p class="lead" style="font-size:15px">${q[1]}</p></details>`).join("")+"</div>").join("")}
const ph=(a)=>a.map(([n,j])=>`<img src="${D[n].im[j]}" alt="${n}">`).join("");
$("#strip2").innerHTML=ph([["Kūmara sourdough",0],["Smoked rye sourdough",0],["Sesame spelt sourdough",0],["Pioneer sourdough",1]]);
$("#crimg").src=document.querySelectorAll("#v-catering .cph")[2].src;
faq();menu();shop();draw();addEventListener("hashchange",route);document.querySelectorAll("a[href^=\"#\"]").forEach(a=>a.addEventListener("click",e=>{const target=a.getAttribute("href");if(target&&target.length>1){e.preventDefault();if(location.hash!==target)location.hash=target;else route();}}));route();

;


(function(){
 const nav=document.getElementById('nav'),header=document.querySelector('header');
 const toggle=document.createElement('button');toggle.type='button';toggle.className='menu-toggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','nav');toggle.textContent='Menu';header.appendChild(toggle);
 function closeMenu(){nav.querySelector("details").open=false;nav.classList.remove('mobile-open');toggle.setAttribute('aria-expanded','false');toggle.textContent='Menu'}
 toggle.addEventListener('click',()=>{const opened=nav.classList.toggle('mobile-open');toggle.setAttribute('aria-expanded',String(opened));toggle.textContent=opened?'Close':'Menu'});
 document.addEventListener("click",event=>{if(!event.target.closest(".shop-nav"))nav.querySelector("details").open=false});
 nav.addEventListener('click' ,e=>{if(e.target.closest('a'))closeMenu()});window.addEventListener('hashchange',closeMenu);window.addEventListener('resize',()=>{if(innerWidth>760)closeMenu()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){drawer(0);closeMenu()}});
 // Persist cart locally; this remains a demonstrator, not a live checkout.
 const previewMode=new URLSearchParams(location.search).get('preview');
 if(previewMode==='cart'){
   cart[P.findIndex(p=>p[0]==="Cheese bun")+"_0"]=1;
   draw();
 }else{
 try{const saved=JSON.parse(localStorage.getItem('dailybread-demo-cart')||'{}');if(saved&&typeof saved==='object')Object.keys(saved).forEach(k=>{const [i,o]=k.split('_').map(Number);if(P[i]&&Number.isInteger(o)&&Number.isFinite(saved[k])&&saved[k]>0)cart[k]=Math.min(99,Math.floor(saved[k]))});draw()}catch(e){}
 const originalDraw=window.draw;window.draw=function(){originalDraw();try{localStorage.setItem('dailybread-demo-cart',JSON.stringify(cart))}catch(e){}};
 }
 {
   const i=P.findIndex(p=>p[0].startsWith("Pineapple, burnt butter"));
   const feature=document.createElement("article");
   feature.className="seasonal-preview";
   feature.innerHTML=`<img src="${D[P[i][0]].im[0]}" alt="Daily Bread pineapple, burnt butter and rum fruit mince tarts"><div><small>Seasonal bake</small><h3>Pineapple, burnt butter &amp; rum mince tarts</h3><p>${f(P[i][1])}</p><a class="btn" href="#p-${i}">Shop mince tarts</a></div>`;
   document.querySelector(".counter-head").after(feature);
 }

 const toast=document.createElement('div');toast.className='site-toast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.body.appendChild(toast);let toastTimeout;
 window.demoToast=function(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>toast.classList.remove('show'),3600)};


 // Make in-page navigation work even if a link targets the currently active route.
 document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{if(a.getAttribute('href')===location.hash)closeMenu()}));
})();

