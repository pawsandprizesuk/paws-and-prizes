(()=>{
const iconHome='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 28Q9 16 16 10Q27 7 31 25M46 28Q55 16 48 10Q37 7 33 25" fill="#9b633c" stroke="currentColor" stroke-width="2.5"/><ellipse cx="32" cy="38" rx="24" ry="22" fill="#f2c16b" stroke="currentColor" stroke-width="2.5"/><ellipse cx="24" cy="36" rx="2.8" ry="3.8" fill="#49352c"/><ellipse cx="40" cy="36" rx="2.8" ry="3.8" fill="#49352c"/><ellipse cx="32" cy="44" rx="4" ry="3" fill="#49352c"/><path d="M32 47q-5 6-9 1m9-1q5 6 9 1" fill="none" stroke="#49352c" stroke-width="2" stroke-linecap="round"/><ellipse cx="14" cy="44" rx="4" ry="2.5" fill="#e9a6a0"/><ellipse cx="50" cy="44" rx="4" ry="2.5" fill="#e9a6a0"/></svg>';
const iconCompetition='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M9 11h20v12c0 8-5 13-10 13S9 31 9 23Z" fill="#f4c84b" stroke="currentColor" stroke-width="2.5"/><path d="M9 16H3v5c0 7 4 10 9 10m17-15h6v5c0 7-4 10-9 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M19 36v8m-8 0h16" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M45 26Q37 16 42 11Q51 9 54 25M59 25Q64 16 60 11Q52 9 50 25" fill="#9b633c" stroke="currentColor" stroke-width="2"/><ellipse cx="52" cy="34" rx="12" ry="13" fill="#f2c16b" stroke="currentColor" stroke-width="2"/><circle cx="48" cy="32" r="1.7" fill="#49352c"/><circle cx="56" cy="32" r="1.7" fill="#49352c"/><path d="M50 38q2 3 4 0" fill="none" stroke="#49352c" stroke-width="1.7" stroke-linecap="round"/><path d="m52 43 2 4 4 .5-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3 4-.5Z" fill="#f4c84b"/></svg>';
const iconCommunity='<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="10" fill="#f4c84b" stroke="currentColor" stroke-width="3"/><circle cx="13" cy="31" r="7" fill="#e9a6a0" stroke="currentColor" stroke-width="2.5"/><circle cx="51" cy="31" r="7" fill="#c5d6b5" stroke="currentColor" stroke-width="2.5"/><path d="M13 53c0-10 7-16 19-16s19 6 19 16M2 53c0-7 4-12 12-13m48 13c0-7-4-12-12-13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const iconBasket='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="m9 27 5 28h36l5-28Z" fill="#f4c84b" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="m21 28 11-17 11 17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M24 36v11m16-11v11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M26 20q6-7 12 0" fill="none" stroke="#fffefa" stroke-width="3" stroke-linecap="round"/></svg>';
const iconAccount='<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="23" r="13" fill="#f2c16b" stroke="currentColor" stroke-width="3"/><path d="M10 57c1-13 9-20 22-20s21 7 22 20" fill="#e8a6a0" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M25 24h.5m13 0h.5" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M28 30q4 4 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const items=[["/","Home",iconHome],["/competitions.html","Competitions",iconCompetition],["/community.html","Community",iconCommunity],["/basket.html","Basket",iconBasket],["/account.html","Account",iconAccount]];
const path=location.pathname,active=path==="/"||path==="/index.html"?"/":path;
const style=document.createElement("style");
style.textContent=`
.pp-bottom-nav{position:fixed;z-index:1000;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:8px max(8px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));background:rgba(255,254,250,.97);backdrop-filter:blur(18px);border-top:1px solid #e9e2d2;box-shadow:0 -8px 30px #171b1810}
.pp-bottom-nav a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;color:#747a70;font-size:10px;font-weight:850;text-decoration:none;padding:3px 1px;border-radius:12px}
.pp-bottom-nav a svg{width:31px;height:31px;display:block;transition:transform .2s}
.pp-bottom-nav a[aria-current=page]{color:#80600b;background:#fff4ce}
.pp-bottom-nav a[aria-current=page] svg{transform:translateY(-2px) scale(1.05)}
.pp-bottom-nav a:focus-visible{outline:3px solid #b58b16;outline-offset:2px}
body{padding-bottom:calc(88px + env(safe-area-inset-bottom))!important}
.pp-mascot-wrap{position:fixed;z-index:990;right:13px;bottom:calc(94px + env(safe-area-inset-bottom));display:flex;align-items:flex-end;gap:8px;pointer-events:none}
.pp-mascot-tip{max-width:155px;padding:9px 12px;background:#fffefa;border:1px solid #eadfbf;border-radius:15px 15px 4px 15px;box-shadow:0 8px 24px #171b181c;color:#33392f;font-size:11px;font-weight:750;line-height:1.35;opacity:0;transform:translateY(6px);transition:opacity .2s,transform .2s}
.pp-mascot-wrap.show-tip .pp-mascot-tip{opacity:1;transform:translateY(0)}
.pp-mascot-button{pointer-events:auto;border:0;background:transparent;padding:0;width:76px;height:88px;cursor:pointer;filter:drop-shadow(0 5px 8px #171b1826);animation:pp-float 3.8s ease-in-out infinite}
.pp-mascot-button svg{width:100%;height:100%;overflow:visible}
.pp-dog-tail{transform-origin:21px 54px;animation:pp-tail .8s ease-in-out infinite alternate}
.pp-dog-body{animation:pp-breathe 2.8s ease-in-out infinite}
.pp-dog-eyes{transform-origin:center;animation:pp-blink 5s infinite}
.pp-dog-mouth{transform-origin:50% 0;animation:pp-yawn 9s ease-in-out infinite}
.pp-mascot-button:focus-visible{outline:3px solid #b58b16;outline-offset:3px;border-radius:50%}
@keyframes pp-float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-5px) rotate(2deg)}}
@keyframes pp-tail{from{transform:rotate(-22deg)}to{transform:rotate(24deg)}}
@keyframes pp-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}
@keyframes pp-blink{0%,45%,48%,100%{transform:scaleY(1)}46.5%{transform:scaleY(.12)}}
@keyframes pp-yawn{0%,69%,74%,100%{transform:scaleY(.55)}71%,73%{transform:scaleY(2.2)}}
@media(min-width:900px){.pp-bottom-nav{left:50%;right:auto;transform:translateX(-50%);width:min(650px,calc(100% - 40px));border:1px solid #e9e2d2;border-bottom:0;border-radius:20px 20px 0 0}.pp-mascot-wrap{right:max(22px,calc((100vw - 1180px)/2))}}
@media(prefers-reduced-motion:reduce){.pp-mascot-button,.pp-dog-tail,.pp-dog-body,.pp-dog-eyes,.pp-dog-mouth{animation:none!important}}
`;
document.head.appendChild(style);
const nav=document.createElement("nav");nav.className="pp-bottom-nav";nav.setAttribute("aria-label","Main navigation");
nav.innerHTML=items.map(([href,label,icon])=>'<a href="'+href+'" '+(active===href?'aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span><span>'+label+'</span></a>').join("");
document.body.appendChild(nav);
const mascot=document.createElement("div");mascot.className="pp-mascot-wrap";mascot.innerHTML='<div class="pp-mascot-tip" id="ppMascotTip">Psst! Ready for a little fun? 🐾</div><button class="pp-mascot-button" type="button" aria-label="Say hello to your Paws and Prizes pet companion" aria-expanded="false"><svg viewBox="0 0 96 108" role="img" aria-label="A friendly animated golden dog"><g class="pp-dog-tail"><path d="M22 66Q5 56 9 43" fill="none" stroke="#9b633c" stroke-width="9" stroke-linecap="round"/></g><g class="pp-dog-body"><ellipse cx="48" cy="82" rx="28" ry="22" fill="#e9b96e" stroke="#9b633c" stroke-width="2"/><ellipse cx="48" cy="91" rx="18" ry="10" fill="#fff0d7"/><path d="M27 35Q12 24 18 53Q20 68 34 62Z" fill="#9b633c"/><path d="M69 35Q84 24 78 53Q76 68 62 62Z" fill="#9b633c"/><ellipse cx="48" cy="49" rx="31" ry="30" fill="#f2c16b" stroke="#9b633c" stroke-width="2.5"/><ellipse cx="48" cy="61" rx="18" ry="13" fill="#fff0d7"/><g class="pp-dog-eyes"><ellipse cx="37" cy="47" rx="3.3" ry="4.5" fill="#49352c"/><ellipse cx="59" cy="47" rx="3.3" ry="4.5" fill="#49352c"/></g><ellipse cx="48" cy="57" rx="4.5" ry="3.2" fill="#49352c"/><path d="M48 60v4" stroke="#49352c" stroke-width="2" stroke-linecap="round"/><path class="pp-dog-mouth" d="M42 65Q48 71 54 65" fill="none" stroke="#49352c" stroke-width="2.3" stroke-linecap="round"/><path d="M34 59q-5 3-7 0m35 0q5 3 7 0" fill="none" stroke="#d98d83" stroke-width="3" stroke-linecap="round"/></g><path d="M28 99q-5 5-10 2m50-2q5 5 10 2" stroke="#9b633c" stroke-width="5" stroke-linecap="round"/></svg></button>';
document.body.appendChild(mascot);
const companion=mascot.querySelector("button"),tip=mascot.querySelector(".pp-mascot-tip");
companion.addEventListener("click",()=>{const show=mascot.classList.toggle("show-tip");companion.setAttribute("aria-expanded",String(show));tip.textContent=show?"I'm your Paws & Prizes pal. Have a look around! 🐾":"Psst! Ready for a little fun? 🐾"});
})();
