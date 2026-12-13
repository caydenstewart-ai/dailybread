const bakery = document.querySelector('#bakery');
const pickupDay = document.querySelector('#pickup-day');
for (const [name] of L) bakery.add(new Option(name === "Federal St" ? "Federal St · Mon–Fri" : name, name));
const aucklandClock = new Intl.DateTimeFormat('en-NZ', {
  timeZone: 'Pacific/Auckland', year: 'numeric', month: 'numeric',
  day: 'numeric', hour: 'numeric', hourCycle: 'h23',
});
function pickupWindow(now = new Date()) {
  const {year, month, day, hour} = Object.fromEntries(
    aucklandClock.formatToParts(now).map(({type, value}) => [type, Number(value)])
  );
  return Date.UTC(year, month - 1, day + (hour >= 12 ? 4 : 3));
}

function populateDates(firstDate = pickupWindow()) {
  pickupDay.replaceChildren(new Option(bakery.value ? 'Choose a date' : 'Choose a bakery first', ''));
  pickupDay.disabled = !bakery.value;
  if (!bakery.value) return;
  fillDates(pickupDay, bakery.value, firstDate);
}
function fillDates(select, store, firstDate = pickupWindow()) {
  for (let offset = 0; offset < 28; offset++) {
    const date = new Date(firstDate);
    date.setUTCDate(date.getUTCDate() + offset);
    const monthDay=date.toISOString().slice(5,10);
    if(store==='' && ['12-25','12-26','01-01','01-02'].includes(monthDay))continue;
    if (store && !permitsPickup(store,date)) continue;
    if (store===null && !L.some(([name])=>permitsPickup(name,date))) continue;
    const label = date.toLocaleDateString('en-NZ',{timeZone:'UTC',weekday:'short',day:'numeric',month:'long'});
    select.add(new Option(label,date.toISOString().slice(0,10)));
  }
}
const fulfilmentDates = {};
for (const method of ['local','shipping']) {
  const label = document.createElement('label');
  label.textContent = method === 'local' ? 'Local delivery date' : 'Nationwide dispatch date';
  const select = document.createElement('select');
  fillDates(select, '');
  label.append(select);
  document.querySelector('[data-method="'+method+'"]').append(label);
  fulfilmentDates[method] = select;
}
bakery.onchange = () => populateDates();
const review = document.createElement('dialog');
review.id = 'review';
review.innerHTML = '<h2>Order preview</h2><ul class="review-items"></ul><p class="summary"></p><p class="fulfilment"></p><p>This is a demo. No payment is taken or order placed.</p><form method="dialog"><button class="btn">Back to cart</button></form>';
document.body.append(review);
document.querySelector('#demo-check').onclick = () => {
  updateClock();
  const method = cartMethod();
  if(method==='pickup' && draft){savePickup.focus();return;}
  if (method === 'pickup' && (!bakery.value || !pickupDay.value)) {
    const field = bakery.value ? pickupDay : bakery;
    field.required = true;
    field.reportValidity();
    return;
  }
  if(method==='local'){
    const input=document.querySelector('#postcode-form input');
    const result=document.querySelector('#postcode-result');
    if(!input.value || !input.checkValidity() || checkedPostcode!==input.value){input.reportValidity();input.focus();return;}
    const zone=findDeliveryZone(checkedPostcode);
    if(!zone){result.textContent='This postcode is outside our local delivery zones. Choose nationwide shipping instead.';input.focus();return;}
    const total=Number(String(document.querySelector('#tot').textContent).replace(/[^\d.]/g,''));
    if(total<25){result.textContent='Local delivery has a $25 minimum. Add another item or choose store pick-up.';input.focus();return;}
  }
  review.querySelector('.summary').textContent = 'Subtotal ' + document.querySelector('#tot').textContent;
  review.querySelector('.fulfilment').textContent = method === 'digital' ? 'Gift card by email' : method === 'pickup' ? bakery.value + ' · ' + pickupDay.selectedOptions[0].textContent : (method==='local'?'Local delivery':'Nationwide shipping') + ' · ' + (method==='shipping'?'Dispatch ':'') + fulfilmentDates[method].selectedOptions[0].textContent;
  const costs=document.querySelector('#delivery-cost');
  if(method==='local' && costs.textContent)review.querySelector('.summary').textContent+=' · '+costs.innerText.replace(/\s+/g,' ');
  if(method==='pickup')review.querySelector('.fulfilment').textContent=savedPickup.innerText.replace(/ · Directions$/,'');
  review.querySelector('.review-items').replaceChildren(...Object.entries(cart).map(([key,quantity])=>{
    const [index,variant]=key.split('_').map(Number);
    const {label,price}=info(index,variant);
    const line=document.createElement('li');
    line.textContent=quantity+' × '+P[index][0]+(label?' · '+label:'')+' · '+f(quantity*price);
    return line;
  }));
  review.showModal();
};
const pickupPanel = document.querySelector('[data-method="pickup"]');
const editor = pickupPanel.querySelector('.pickup-fields');
const note = pickupPanel.querySelector('small');
const details = document.createElement('details');
details.className = 'collect';
details.innerHTML = '<summary>When can I collect?</summary>';
const savedPickup = document.createElement('p');
const editPickup = document.createElement('button');
editPickup.type = 'button';
editPickup.className = 'edit-pickup';
editPickup.textContent = 'Edit pickup';
pickupPanel.prepend(savedPickup, editPickup);
let draft=null;
window.savedBakeryName=()=>draft ? draft[0] : (pickupDay.value?bakery.value:'');
const savePickup=document.createElement('button'), cancelPickup=document.createElement('button');
savePickup.textContent='Save pickup';cancelPickup.textContent='Cancel';
const controls=document.createElement('div');controls.className='pickup-controls';
controls.append(savePickup,cancelPickup);
savePickup.onclick=()=>{
 if(!bakery.value || !pickupDay.value){const field=bakery.value?pickupDay:bakery;field.required=true;field.reportValidity();return}
 draft=null;showPickupSummary();draw();editPickup.focus();
};
function cancelChanges(){
 if(!draft)return;
 const [store,date]=draft;draft=null;bakery.value=store;populateDates();pickupDay.value=date;
 showPickupSummary();draw();updatePickupHints();
}
cancelPickup.onclick=()=>{cancelChanges();editPickup.focus()};
document.querySelector('.methods').addEventListener('change',cancelChanges);
function showPickupSummary(){
  const complete = Boolean(bakery.value && pickupDay.value);
  savedPickup.textContent = complete ? 'Pickup at '+bakery.value+' · '+pickupDay.selectedOptions[0].textContent : '';
  if(complete){
    const store=L.find(([name])=>name===bakery.value);
    const opens=store[1].startsWith("8.30am")?"8.30am":"8am";
    savedPickup.append(" · Collect from "+opens,document.createElement("br"),store[2]+" · ");
    const directions=document.createElement("a");
    directions.href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(store[2]+", New Zealand");
    directions.textContent="Directions";directions.target="_blank";directions.rel="noopener";
    savedPickup.append(directions);
  }
  savedPickup.hidden=Boolean(draft)||!complete;
  controls.hidden=!draft;
  editPickup.hidden = !complete || Boolean(draft);
  editor.style.display = complete && !draft ? 'none' : '';
}
editPickup.onclick = () => {draft=[bakery.value,pickupDay.value];showPickupSummary();bakery.focus();};
window.mountPickup = function(){
  const slot = document.querySelector('#product-pickup');
  if (/^#p-\d+$/.test(location.hash) && slot) {
    slot.append(details);
    details.append(editor,note);
    editor.style.display='';
  } else {
    pickupPanel.append(editor,controls,note);
    showPickupSummary();
  }
};
editor.addEventListener('change', () => {
  if (details.contains(editor) && bakery.value) document.querySelector('[name=method][value=pickup]').click();
  if (pickupPanel.contains(editor)) showPickupSummary();
  draw();
});
window.addEventListener('hashchange',()=>{cancelChanges();mountPickup()});
mountPickup();

const pickupHints = [...document.querySelectorAll('.earliest')].map(container => {
  const date = document.createElement('span');
  date.setAttribute('aria-live', 'polite');
  const label = document.createElement('label');
  label.textContent = 'Check your bakery ';
  const select = bakery.cloneNode(true);
  select.removeAttribute('id');
  label.append(select);
  container.replaceChildren(date, label);
  select.addEventListener('change', () => {
    bakery.value = select.value;
    populateDates();
    if (bakery.value) document.querySelector('[name=method][value=pickup]').click();
    showPickupSummary();
    draw();
    updatePickupHints();
  });
  return {date, select};
});
function updatePickupHints(firstDate = pickupWindow()) {
  const probe = document.createElement('select');
  fillDates(probe, bakery.value || null, firstDate);
  for (const {date, select} of pickupHints) {
    select.value = bakery.value;
    date.textContent = probe.options.length ? 'Estimated earliest pickup: ' + probe.options[0].text : 'No pickup dates available';
  }
}
bakery.addEventListener('change', () => updatePickupHints());
window.addEventListener('hashchange', () => updatePickupHints());
function refreshDates(firstDate){
  updatePickupHints(firstDate);
  const previous=pickupDay.value;
  populateDates(firstDate);
  if([...pickupDay.options].some(option=>option.value===previous)) pickupDay.value=previous;
  for (const select of Object.values(fulfilmentDates)){
    const value=select.value;
    select.replaceChildren();
    fillDates(select, '', firstDate);
    if([...select.options].some(option=>option.value===value)) select.value=value;
  }
  if(pickupPanel.contains(editor)) showPickupSummary();
}
let currentPickupWindow = pickupWindow();
refreshDates(currentPickupWindow);
function updateClock() {
  const firstDate = pickupWindow();
  if (firstDate === currentPickupWindow) return;
  currentPickupWindow = firstDate;
  refreshDates(firstDate);
}
setInterval(updateClock, 1000);
window.addEventListener('focus', updateClock);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateClock();
});
