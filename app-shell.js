(()=>{
const photo=(src,alt,extra="")=>'<span class="pp-nav-photo-wrap '+extra+'"><img class="pp-nav-photo" src="'+src+'" alt="'+alt+'" loading="lazy" />'+(extra==="pp-nav-trophy"?'<span class="pp-nav-trophy" aria-hidden="true">🏆</span>':"")+'</span>';
const iconHome=photo("https://images.pexels.com/photos/15488735/pexels-photo-15488735.jpeg?auto=compress&cs=tinysrgb&w=480&h=480&fit=crop","Goldendoodle");
const iconCompetition=photo("https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=480&h=480&fit=crop&crop=faces&q=90","Cat");
const iconCommunity=photo("https://www.publicdomainpictures.net/pictures/770000/velka/dog-and-cat-peeking-17730444098V6.jpg","Dog and cat together");
const iconBasket=photo("https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=240&h=240&fit=crop&crop=faces&q=90","Rabbit");
const iconAccount=photo("https://images.unsplash.com/photo-1425082661705-1834bfd09dca?w=480&h=480&fit=crop&crop=faces&q=90","Hamster");
const items=[["/","Home",iconHome],["/competitions.html","Competitions",iconCompetition],["/community.html","Community",iconCommunity],["/basket.html","Basket",iconBasket],["/account.html","Account",iconAccount]];
const path=location.pathname,active=path==="/"||path==="/index.html"?"/":path;
const style=document.createElement("style");
style.textContent=`
.pp-bottom-nav{position:fixed;z-index:1000;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:8px max(8px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));background:rgba(255,254,250,.97);backdrop-filter:blur(18px);border-top:1px solid #e9e2d2;box-shadow:0 -8px 30px #171b1810}
.pp-bottom-nav a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;color:#747a70;font-size:10px;font-weight:850;text-decoration:none;padding:3px 1px;border-radius:12px;white-space:nowrap}
.pp-nav-photo-wrap{position:relative;width:42px;height:42px;display:block;flex:0 0 42px;transition:transform .2s}
.pp-nav-photo{width:42px;height:42px;display:block;object-fit:cover;object-position:center;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 5px #171b1826}
.pp-nav-trophy{position:absolute;right:-5px;bottom:-4px;width:17px;height:17px;display:grid;place-items:center;background:#fff4ce;border:1px solid #e4c46d;border-radius:50%;font-size:10px;line-height:1}
.pp-bottom-nav a[aria-current=page] .pp-nav-photo-wrap{transform:translateY(-2px) scale(1.05)}
.pp-bottom-nav a[aria-current=page]{color:#80600b;background:#fff4ce}

.pp-bottom-nav a:focus-visible{outline:3px solid #b58b16;outline-offset:2px}
body{padding-bottom:calc(88px + env(safe-area-inset-bottom))!important}
.pp-mascot-wrap{position:fixed;z-index:990;right:13px;bottom:calc(94px + env(safe-area-inset-bottom));display:flex;align-items:flex-end;gap:8px;pointer-events:none}
.pp-mascot-tip{max-width:155px;padding:9px 12px;background:#fffefa;border:1px solid #eadfbf;border-radius:15px 15px 4px 15px;box-shadow:0 8px 24px #171b181c;color:#33392f;font-size:11px;font-weight:750;line-height:1.35;opacity:0;transform:translateY(6px);transition:opacity .2s,transform .2s}
.pp-mascot-wrap.show-tip .pp-mascot-tip{opacity:1;transform:translateY(0)}
.pp-mascot-button{pointer-events:auto;border:0;background:transparent;padding:0;width:76px;height:88px;cursor:pointer;filter:drop-shadow(0 5px 8px #171b1826);animation:pp-float 3.8s ease-in-out infinite}
.pp-mascot-photo{width:78px;height:92px;display:block;object-fit:cover;object-position:center 35%;border-radius:48% 48% 42% 42%;border:3px solid #fffefa;box-shadow:0 5px 16px #171b1830}
.pp-mascot-button:focus-visible{outline:3px solid #b58b16;outline-offset:3px;border-radius:50%}
@keyframes pp-float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-5px) rotate(2deg)}}
.pp-mascot-photo{animation:pp-breathe 4.5s ease-in-out infinite;transform-origin:50% 85%}
@keyframes pp-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.018)}}
.pp-mascot-button.pp-hedgehog-curled .pp-mascot-photo{transform:scale(.82) rotate(180deg);border-radius:50%;object-position:center}
.pp-mascot-button.pp-win-celebration{animation:pp-win-bounce .65s ease-in-out 4}
.pp-mascot-button.pp-win-celebration .pp-mascot-photo{animation:pp-win-roll .8s ease-in-out 2}
@keyframes pp-win-bounce{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-16px) rotate(-12deg)}75%{transform:translateY(-8px) rotate(12deg)}}
@keyframes pp-win-roll{0%{transform:rotate(0) scale(1)}60%{transform:rotate(360deg) scale(.92)}100%{transform:rotate(360deg) scale(1)}}
.pp-win-confetti{position:absolute;inset:-12px;pointer-events:none;opacity:0}
.pp-win-celebration+.pp-win-confetti{opacity:1}
.pp-win-confetti:before{content:"🎉 ✨ 🎊 ✨";position:absolute;inset:-14px -30px auto auto;font-size:17px;animation:pp-confetti 1.6s ease-out both}
@keyframes pp-confetti{0%{opacity:0;transform:translateY(10px) scale(.5)}25%{opacity:1}100%{opacity:0;transform:translateY(-55px) scale(1.2)}}

@media(min-width:900px){.pp-bottom-nav{left:50%;right:auto;transform:translateX(-50%);width:min(650px,calc(100% - 40px));border:1px solid #e9e2d2;border-bottom:0;border-radius:20px 20px 0 0}.pp-mascot-wrap{right:max(22px,calc((100vw - 1180px)/2))}}
@media(prefers-reduced-motion:reduce){.pp-mascot-button{animation:none!important}}
`;
document.head.appendChild(style);
const nav=document.createElement("nav");nav.className="pp-bottom-nav";nav.setAttribute("aria-label","Main navigation");
nav.innerHTML=items.map(([href,label,icon])=>'<a href="'+href+'" '+(active===href?'aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span><span>'+label+'</span></a>').join("");
document.body.appendChild(nav);
function petEmojiArt(emoji){const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" rx="120" fill="#f5edda"/><text x="120" y="158" text-anchor="middle" font-size="132">'+emoji+'</text></svg>';return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)}
const petPhotos={"dog":"https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=360&h=440&fit=crop&crop=faces","mainecoon":"https://images.unsplash.com/photo-1558391656-72115af13d76?w=600&h=600&fit=crop&crop=faces&q=85","cat":"https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&h=600&fit=crop&crop=faces","rabbit":"https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=360&h=440&fit=crop&crop=faces","hamster":"https://images.unsplash.com/photo-1425082661705-1834bfd09dca?w=360&h=440&fit=crop&crop=faces","guineapig":petEmojiArt("🐹"),"rat":petEmojiArt("🐭"),"mouse":petEmojiArt("🐭"),"ferret":"https://blog-imgs-174.fc2.com/h/i/g/higopet15/20241006121010975.jpeg","chinchilla":petEmojiArt("🐭"),"hedgehog":petEmojiArt("🦔"),"parrot":"https://images.unsplash.com/photo-1588398456836-0fce67467a23?fit=crop&crop=faces&w=600&q=85","budgie":petEmojiArt("🐦"),"cockatiel":petEmojiArt("🐤"),"beardeddragon":"https://images.unsplash.com/photo-1530525393181-2483a388767e?fit=crop&crop=faces&w=600&q=85","gecko":petEmojiArt("🦎"),"tortoise":petEmojiArt("🐢"),"snake":petEmojiArt("🐍")};
let selectedPet="dog",selectedPetName="";try{const saved=localStorage.getItem("pp_profile_pet_v1");if(petPhotos[saved])selectedPet=saved;selectedPetName=localStorage.getItem("pp_profile_pet_name_v1")||""}catch(e){}

const companionStack=document.createElement("div");
companionStack.className="pp-companion-stack";
companionStack.setAttribute("aria-label","Your active pet companions");
companionStack.style.cssText="position:fixed;z-index:990;right:10px;bottom:calc(94px + env(safe-area-inset-bottom));display:none;flex-direction:column-reverse;align-items:center;gap:8px;max-height:62vh;overflow-y:auto;padding:5px 3px;pointer-events:auto;scrollbar-width:thin";
document.body.appendChild(companionStack);
const companionStyle=document.createElement("style");
companionStyle.textContent=".pp-companion-item{position:relative;display:flex;align-items:center;justify-content:flex-end;gap:6px;pointer-events:auto}.pp-companion-tip{max-width:120px;padding:7px 9px;background:#fffefa;border:1px solid #eadfbf;border-radius:12px 12px 3px 12px;box-shadow:0 5px 16px #171b181c;color:#33392f;font-size:10px;font-weight:750;line-height:1.3;display:none}.pp-companion-item.pp-tip-open .pp-companion-tip{display:block}.pp-companion-button{border:0;background:transparent;padding:0;width:62px;height:68px;cursor:pointer;filter:drop-shadow(0 4px 7px #171b1826);animation:pp-float 3.8s ease-in-out infinite}.pp-companion-photo{width:60px;height:64px;display:block;object-fit:cover;object-position:center;border-radius:48%;border:3px solid #fffefa;box-shadow:0 4px 12px #171b1830}.pp-companion-button:focus-visible{outline:3px solid #b58b16;outline-offset:3px;border-radius:50%}.pp-companion-button.pp-win-celebration{animation:pp-win-bounce .65s ease-in-out 4}@media(max-width:380px){.pp-companion-button{width:52px;height:58px}.pp-companion-photo{width:50px;height:54px}.pp-companion-tip{max-width:95px}}";
document.head.appendChild(companionStyle);
function applyCompanions(pets){
 const active=(pets||[]).filter(p=>p&&p.photo&&/^data:image\/(jpeg|png|webp);base64,/.test(p.photo));
 companionStack.innerHTML="";
 if(!active.length){companionStack.style.display="none";return;}
 active.forEach((pet,index)=>{
  const item=document.createElement("div");item.className="pp-companion-item";
  const tip=document.createElement("div");tip.className="pp-companion-tip";tip.textContent=pet.name?"Hi, I’m "+pet.name+"! 🐾":"Your Paws & Prizes pal!";
  const button=document.createElement("button");button.type="button";button.className="pp-companion-button";button.setAttribute("aria-label","Say hello to "+(pet.name||"your pet companion"));
  const img=document.createElement("img");img.className="pp-companion-photo";img.src=pet.photo;img.alt=pet.name||"Your pet companion";img.loading="lazy";button.appendChild(img);
  button.addEventListener("click",()=>{const opened=item.classList.toggle("pp-tip-open");button.setAttribute("aria-expanded",String(opened));});
  item.append(tip,button);companionStack.appendChild(item);
 });
 companionStack.style.display="flex";
}
window.addEventListener("pp-companions-updated",event=>applyCompanions((event.detail&&event.detail.pets)||[]));
window.addEventListener("pp-companion-updated",event=>{const d=event.detail||{};applyCompanions(d.photo?[{photo:d.photo,name:d.name||""}]:[]);});
fetch("/api/test/pets").then(r=>r.ok?r.json():[]).then(pets=>{
 const active=pets.filter(p=>Number(p.is_active)===1).map(p=>({photo:p.photo_data,name:p.pet_name||"",type:p.pet_type}));
 applyCompanions(active);
}).catch(()=>{});
window.addEventListener("pp-companion-win",event=>{
 const items=[...companionStack.querySelectorAll(".pp-companion-item")];
 items.forEach(item=>{const button=item.querySelector(".pp-companion-button");button.classList.add("pp-win-celebration");item.classList.add("pp-tip-open");const tip=item.querySelector(".pp-companion-tip");tip.textContent=(event.detail&&event.detail.message)||"You won! 🎉";});
 setTimeout(()=>items.forEach(item=>{item.querySelector(".pp-companion-button").classList.remove("pp-win-celebration");item.classList.remove("pp-tip-open");}),3200);
});

})();

// PWA setup: shared across public customer pages; keep private admin outside the app shell.
(()=>{
  const head=document.head;
  const ensure=(selector,tag,attrs)=>{
    let node=head.querySelector(selector);
    if(!node){node=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));head.appendChild(node);}
    return node;
  };
  ensure('link[rel="manifest"]',"link",{rel:"manifest",href:"/manifest.webmanifest"});
  ensure('link[rel="apple-touch-icon"]',"link",{rel:"apple-touch-icon",href:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAIAAACyr5FlAAAEiUlEQVR42u3dy3HdMAyFYZtzO3EJLiNL1+k+snEJ7iIFZJEZjye5sfUiCYDfWdpXL+DXAShR0uOvnz8eiO6pCQGBg8BB4CBwEDgIHAQOAgeBg8BBBA4CB4GDwEHgIHAQOAgcVFU3IXh4eHh6ebv79/fX55XD8rj4BOP/YQGRpeHYgsXiiDRk9FsEHEuQsSYfy5WV8wnuVF/u7tjcWrYWHFed+tfm7Nu9moXIQnBcWxQuSdiuXRqPSEPGrBXuXcP4jscV0kywDuajyUSuUc9IPjhHPlKH8dEkI2PfMIYPzpEV0wF8gINWhWPA6bVxEz32pPfRcQ4CR1ED62oeTUoSbWiwbsHTWWCKTW90nl7eOkXpFjx8H/9afDrnoj3HxG6fQsOxK+X4WAiOFSZyjtnhTltp6aLGP4o7x8kE46MsHJekFh9LjFYIHNef8cyDc9AacAyeAj7somrVq7ecgwLAEW0KOK3uHAMMv/AdQWWFwFHXuvptZRAcEx8e6Zqe2rNMvDCupi6ZU7dEWel0fse0jaeXt7tW+r+/6zkqtx0f69+S/l2INBmqYRs95tQ1Z/CAVfUj6c+aO82pW6usXJKk1J6xa8Hleo6TqT28eA+k3l+fu86pW7EhDZXgyFp0tHIgzefJuJat87bxrXmsO5R9f33emK3tvxzGxxgPG/ce0n5X0M9HavAnNU6G4vAIZW8MXT6f0EycqQgjd9UV0kw4fr4YOsDMwJGGj8qvt17q7te1TfGFHfEu6TmiWIhPakT8dEE6DRv36TkozGhl4q1R0nN0tOXVcJwAxyU3BTbmacDrxgsTM8c5TvLxdT4GPwP3eXPFQJlWVg7zcTcBQR6KLAbKzJ7jAB9/RTzyg7IF3qA6uSHdxUe/OwsoCTGUPdzQfVxGzPtYfbqdDzGU/cISkrrFt0aSwkWif3S4/Os3jlHSIyz/7klDhmMMXVbWxCJ+obnBAiJxRyvIOBCBMY/+3mDBQkI7BzIOxGTA5IeGDAOZoM6BjDPx6f3SgBsstCCxnAMZV0Ws6xslGjKW5ePbBRsy1uRjyyIeTSiiXXxs/PHQu7JsYwAHFw5wKryfAx9bon2g9AyCAxlz60jcoSwykkZVQ0rz4GAbeWPbkIEPZYUiwcE2spsH5yBwUBw41JQClYVz0Fg42EYN8+AcBA4CB4WGQ8NRpu3gHAQOAgeBg8BB4CBwEDgIHAQOAgfRADh8em2WLo885yBwEDgoOhzajgINB+egGXAwj+y2wTkIHBQNDpUldU3hHDQPDuaR1zZGOAc+8sZWWaGpcDCPpFFtZY4EGYnLCj7SRbKVPCpkaEipFhzMI1H0WvkjREaysoKPFBEb+hmvf+U1QJFPpLbskSMjwWgFH2Ej00QBGUF7Di1I5FOliYsI5HCOlS0k4IkRFI6lEAnrl03UHGNK5yjsIim4TwNHGUQS2WEyOFIjkq5KpoQjFyV5O6fccESmpEA3XQSOIKAUG14VhGMwKIXH28XhuJaY1a7urwgHbZTZ5wQOAgeBg8BB4CBwEDgIHAQOAgcROAgcdIF+A9oxMZpqg93fAAAAAElFTkSuQmCC",sizes:"180x180"});
  const theme=ensure('meta[name="theme-color"]',"meta",{name:"theme-color"});
  theme.content="#f4c84b";
  ensure('meta[name="mobile-web-app-capable"]',"meta",{name:"mobile-web-app-capable",content:"yes"});
  ensure('meta[name="apple-mobile-web-app-capable"]',"meta",{name:"apple-mobile-web-app-capable",content:"yes"});
  ensure('meta[name="apple-mobile-web-app-title"]',"meta",{name:"apple-mobile-web-app-title",content:"Paws & Prizes"});
  ensure('meta[name="apple-mobile-web-app-status-bar-style"]',"meta",{name:"apple-mobile-web-app-status-bar-style",content:"default"});
  if("serviceWorker" in navigator && location.protocol==="https:"){
    window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(error=>console.warn("Paws & Prizes app setup unavailable:",error)));
  }
})();
