(()=>{
const photo=(src,alt,extra="")=>'<span class="pp-nav-photo-wrap '+extra+'"><img class="pp-nav-photo" src="'+src+'" alt="'+alt+'" loading="lazy" />'+(extra==="pp-nav-trophy"?'<span class="pp-nav-trophy" aria-hidden="true">🏆</span>':"")+'</span>';
const iconHome=photo("https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=240&h=240&fit=crop&crop=faces&q=90","Dog");
const iconCompetition=photo("https://images.unsplash.com/photo-1552053831-71594a27632d?w=240&h=240&fit=crop&crop=faces&q=90","Dog");
const iconCommunity=photo("https://www.publicdomainpictures.net/pictures/770000/velka/dog-and-cat-peeking-17730444098V6.jpg","Dog and cat together");
const iconBasket=photo("https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=240&h=240&fit=crop&crop=faces&q=90","Rabbit");
const iconAccount=photo("https://images.unsplash.com/photo-1558391656-72115af13d76?w=240&h=240&fit=crop&crop=faces&q=90","Fluffy cat");
const items=[["/","Home",iconHome],["/competitions.html","Competitions",iconCompetition],["/community.html","Community",iconCommunity],["/basket.html","Basket",iconBasket],["/account.html","Account",iconAccount]];
const path=location.pathname,active=path==="/"||path==="/index.html"?"/":path;
const style=document.createElement("style");
style.textContent=`
.pp-bottom-nav{position:fixed;z-index:1000;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:8px max(8px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));background:rgba(255,254,250,.97);backdrop-filter:blur(18px);border-top:1px solid #e9e2d2;box-shadow:0 -8px 30px #171b1810}
.pp-bottom-nav a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;color:#747a70;font-size:10px;font-weight:850;text-decoration:none;padding:3px 1px;border-radius:12px}
.pp-nav-photo-wrap{position:relative;width:40px;height:40px;display:block;transition:transform .2s}
.pp-nav-photo{width:40px;height:40px;display:block;object-fit:cover;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 5px #171b1826}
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
const mascot=document.createElement("div");mascot.className="pp-mascot-wrap";mascot.innerHTML='<div class="pp-mascot-tip" id="ppMascotTip">Psst! Ready for a little fun? 🐾</div><button class="pp-mascot-button" type="button" aria-label="Say hello to your Paws and Prizes pet companion" aria-expanded="false"><img class="pp-mascot-photo" src="'+petPhotos[selectedPet]+'" alt="Your chosen animal companion" loading="lazy" /></button><span class="pp-win-confetti" aria-hidden="true"></span>';
document.body.appendChild(mascot);
mascot.style.display="none";
const companion=mascot.querySelector("button"),tip=mascot.querySelector(".pp-mascot-tip");
const accountNavPhoto=nav.querySelector('a[href="/account.html"] .pp-nav-photo');
window.addEventListener("pp-pet-changed",event=>{const pet=event.detail&&event.detail.pet;if(!petPhotos[pet])return;selectedPet=pet;mascot.querySelector(".pp-mascot-photo").src=petPhotos[pet];mascot.querySelector(".pp-mascot-photo").alt="Your chosen "+pet+" companion";if(accountNavPhoto){accountNavPhoto.src=petPhotos[pet];accountNavPhoto.alt="Your chosen "+pet+" companion"}});
function applyCompanion(photo,name){
 const img=mascot.querySelector(".pp-mascot-photo");
 if(photo&&/^data:image\/(jpeg|png|webp);base64,/.test(photo)){img.src=photo;mascot.style.display="flex";}else{mascot.style.display="none";}
 selectedPetName=name||"";
 tip.textContent=selectedPetName?"Hi, I’m "+selectedPetName+"! 🐾":"Psst! Ready for a little fun? 🐾";
 img.alt=selectedPetName?selectedPetName+", your Paws & Prizes companion":"Your pet companion";
}
window.addEventListener("pp-companion-updated",event=>{const d=event.detail||{};applyCompanion(d.photo,d.name)});
fetch("/api/test/pets").then(r=>r.ok?r.json():[]).then(pets=>{
 const active=pets.find(p=>Number(p.is_active)===1)||pets[0];
 if(active){selectedPetName=active.pet_name||"";try{localStorage.setItem("pp_companion_name_v1",selectedPetName)}catch(e){}applyCompanion(active.photo_data,selectedPetName)}
}).catch(()=>{});
window.addEventListener("pp-pet-name-changed",event=>{const detail=event.detail||{};if(detail.pet!==selectedPet)return;selectedPetName=detail.name||"";try{localStorage.setItem("pp_profile_pet_name_v1",selectedPetName)}catch(e){}tip.textContent=selectedPetName?"Hi, I’m "+selectedPetName+"! 🐾":"Psst! Ready for a little fun? 🐾"});
window.addEventListener("pp-companion-win",event=>{const winPet=mascot.querySelector(".pp-mascot-photo");companion.classList.remove("pp-hedgehog-curled");companion.classList.add("pp-win-celebration");tip.textContent=(event.detail&&event.detail.message)||"You won! 🎉";mascot.classList.add("show-tip");if(selectedPet==="hedgehog"){winPet.style.transformOrigin="center";winPet.style.animation="pp-win-roll .8s ease-in-out 2"}setTimeout(()=>{companion.classList.remove("pp-win-celebration");mascot.classList.remove("show-tip");winPet.style.animation="";},3200)});

if(accountNavPhoto){accountNavPhoto.src=petPhotos[selectedPet];accountNavPhoto.alt="Your chosen "+selectedPet+" companion"}
companion.addEventListener("click",()=>{if(selectedPet==="hedgehog"){companion.classList.toggle("pp-hedgehog-curled");tip.textContent=companion.classList.contains("pp-hedgehog-curled")?"I'm having a little curl-up! 🦔":"I'm back! 🦔";mascot.classList.add("show-tip");return}const show=mascot.classList.toggle("show-tip");companion.setAttribute("aria-expanded",String(show));tip.textContent=show?"I'm your Paws & Prizes pal. Have a look around! 🐾":"Psst! Ready for a little fun? 🐾"});
})();

// PWA setup: shared across the public customer pages; admin remains outside the app shell.
(()=>{
  const head=document.head;
  if(!head.querySelector('link[rel="manifest"]')){
    const manifest=document.createElement("link");manifest.rel="manifest";manifest.href="/manifest.webmanifest";head.appendChild(manifest);
  }
  const theme=head.querySelector('meta[name="theme-color"]')||document.createElement("meta");
  theme.name="theme-color";theme.content="#f4c84b";if(!theme.parentNode)head.appendChild(theme);
  const appleCap=document.createElement("meta");appleCap.name="apple-mobile-web-app-capable";appleCap.content="yes";head.appendChild(appleCap);
  const appleTitle=document.createElement("meta");appleTitle.name="apple-mobile-web-app-title";appleTitle.content="Paws & Prizes";head.appendChild(appleTitle);
  const appleStatus=document.createElement("meta");appleStatus.name="apple-mobile-web-app-status-bar-style";appleStatus.content="default";head.appendChild(appleStatus);
  if("serviceWorker" in navigator && location.protocol==="https:"){
    window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(error=>console.warn("Paws & Prizes app setup unavailable:",error)));
  }
})();
