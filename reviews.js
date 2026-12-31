(function(){
 'use strict';
 const list=document.querySelector('#review-list'),status=document.querySelector('#review-status'),form=document.querySelector('#review-form');
 const admin=/\/reviews-admin(?:\.html)?\/?$/.test(location.pathname);
 const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 function reviewText(body){
  const text=node('p',body,'review-body');
  if(admin||(body.length<=320&&body.split('\n').length<=6))return [text];
  text.classList.add('is-short');
  const more=node('button','Read more','review-more');
  more.type='button';
  more.setAttribute('aria-expanded','false');
  more.addEventListener('click',()=>{
    const short=text.classList.toggle('is-short');
    more.textContent=short?'Read more':'Read less';
    more.setAttribute('aria-expanded',String(!short));
  });
  return [text,more];
 }
 async function load(){
  try{const response=await fetch('/api/reviews'+(admin?'?admin=1':''),{cache:'no-store'}),data=await response.json();if(!response.ok)throw Error(data.error||'Could not load reviews.');list.replaceChildren();
   if(!data.reviews.length){
    if(admin)list.append(node('p','No reviews have been submitted yet.'));
    else{
      const empty=node('div','','review-empty');
      empty.append(node('h3','No reviews here yet'),node('p','Worked with Holostasis? Yours could be the first. Every review is checked before it is published.'));
      list.append(empty);
    }
  }
   for(const review of data.reviews){const card=node('article','','review-card');const rating=node('div','★'.repeat(review.rating)+'☆'.repeat(5-review.rating),'review-stars');rating.setAttribute('role','img');rating.setAttribute('aria-label',review.rating+' out of 5 stars');card.append(node('h3',review.name),rating,node('div',(['4 Wheel Wonders','Pocket Rockets'].includes(review.service)?'Wheel Wonders':review.service)+(admin?' · '+review.status:''),'review-meta'),...reviewText(review.body),node('small',new Date(review.created_at).toLocaleDateString('en-GB')));
    if(review.photo_count>0){
      const photos=node('div','','review-photos');
      for(let i=0;i<review.photo_count;i++){
        const url='/api/reviews?photo='+encodeURIComponent(review.id+'/'+i)+(admin?'&admin=1':'');
        const link=node('a','');
        link.href=url;
        link.target='_blank';
        link.rel='noopener';
        const image=node('img','');
        image.src=url;
        image.alt='Photo '+(i+1)+' from '+review.name+'’s review';
        image.loading='lazy';
        image.decoding='async';
        link.append(image);
        photos.append(link);
      }
      card.append(photos);
    }
    if(admin){for(const [action,label]of [['approve','Publish'],['hide','Hide'],['delete','Delete']]){const b=node('button',label,'button ghost');b.type='button';b.addEventListener('click',async()=>{if(action==='delete'&&!confirm('Permanently delete this review?'))return;b.disabled=true;try{const r=await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:review.id,action})});const result=await r.json();if(!r.ok)throw Error(result.error);status.textContent='Review updated.';await load();}catch(e){status.textContent=e.message;b.disabled=false;}});card.append(b);}}
    list.append(card);
   }
  }catch{
   const retry=node('button','Try again','button ghost');
   retry.type='button';
   retry.addEventListener('click',()=>{retry.disabled=true;load();});
   list.replaceChildren(node('p','Reviews could not be loaded just now.'),retry);
  }
 }
 const openReview=document.querySelector('#open-review');
 openReview?.addEventListener('click',()=>{
   form.hidden=!form.hidden;
   openReview.setAttribute('aria-expanded',String(!form.hidden));
   openReview.textContent=form.hidden?'Leave a review':'Close review form';
   if(!form.hidden)document.querySelector('#review-form-title').focus();
 });
 // "Leave a review" in My Bookings opens the form with the right service chosen.
 const reviewed=new URLSearchParams(location.search).get('review');
 if(openReview&&reviewed!==null){
   history.replaceState(history.state,'',location.pathname+location.hash);
   if([...form.elements.service.options].some(option=>option.value===reviewed))form.elements.service.value=reviewed;
   openReview.click();
 }

 const ratingText=document.querySelector('#rating-text');
 function showRating(){
   const chosen=form.querySelector('[name=rating]:checked');
   ratingText.textContent=chosen?chosen.value+' out of 5 · '+chosen.dataset.label:'Choose a rating';
 }
 if(ratingText)form.addEventListener('change',showRating);

 // Chosen photos live here so that each one can be removed before sending.
 const photoInput=form?.elements.photos;
 const photoStatus=document.querySelector('#review-photo-status');
 let picked=[];
 function showPhotos(){
   const previews=document.querySelector('#review-previews');
   for(const image of previews.querySelectorAll('img'))URL.revokeObjectURL(image.src);
   previews.replaceChildren(...picked.map((file,i)=>{
     const item=node('li','');
     const image=node('img','');
     image.src=URL.createObjectURL(file);
     image.alt='Chosen photo '+(i+1);
     const remove=node('button','Remove');
     remove.type='button';
     remove.setAttribute('aria-label','Remove photo '+(i+1));
     remove.addEventListener('click',()=>{
       picked.splice(i,1);
       photoStatus.textContent='Photo removed.';
       showPhotos();
       photoInput.focus();
     });
     item.append(image,remove);
     return item;
   }));
 }
 photoInput?.addEventListener('change',()=>{
   const files=[...photoInput.files];
   photoInput.value='';
   const usable=files.filter(file=>['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size<=20*1024*1024);
   const room=3-picked.length;
   picked.push(...usable.slice(0,room));
   photoStatus.textContent=[
     usable.length<files.length?'Choose JPG, PNG or WebP photos smaller than 20 MB each.':'',
     usable.length>room?'You can add up to 3 photos.':'',
   ].filter(Boolean).join(' ')||picked.length+' of 3 photos added.';
   showPhotos();
 });

 async function preparePhoto(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
     throw Error('Choose JPG, PNG or WebP photos.');
   }
   if(file.size>20*1024*1024)throw Error('Choose photos smaller than 20 MB each.');
   let image;
   try{image=await createImageBitmap(file);}
   catch{throw Error('One of your photos could not be opened. Try a different photo.');}
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1280/Math.max(image.width,image.height));
   canvas.width=Math.max(1,Math.round(image.width*scale));
   canvas.height=Math.max(1,Math.round(image.height*scale));
   const ctx=canvas.getContext('2d',{alpha:false});
   try{
     ctx.fillStyle='#fff';
     ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
   }finally{image.close();}
   for(const quality of [0.85,0.68,0.5,0.32]){
     const jpeg=canvas.toDataURL('image/jpeg',quality).split(',')[1];
     if(jpeg.length<=460000)return jpeg;
   }
   throw Error('One of your photos is too large. Try a smaller photo.');
 }

 if(form)form.addEventListener('submit',async event=>{event.preventDefault();if(!form.reportValidity())return;const button=form.querySelector('button[type=submit]');button.disabled=true;status.textContent='Submitting your review…';try{const data=Object.fromEntries(new FormData(form));delete data.photos;const photos=[];for(const file of picked)photos.push(await preparePhoto(file));if(photos.length)data.photos=photos;data.rating=Number(data.rating);data.consent=form.elements.consent.checked;const r=await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw Error(result.error||'Your review could not be saved.');form.reset();picked=[];photoStatus.textContent='';showPhotos();showRating();status.textContent='Thank you! Your review has been saved and is awaiting approval before publication.';}catch(e){status.textContent=e.message;}finally{button.disabled=false;}});
 if(!admin)fetch('/api/reviews?admin=1',{cache:'no-store'}).then(r=>{if(r.ok)document.querySelector('#manage-reviews').hidden=false;}).catch(()=>{});
 load();
})();

