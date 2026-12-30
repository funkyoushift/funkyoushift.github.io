// First-party choice manager. No third-party script is needed to ask or decline.
(function () {
  'use strict';
  if (window.FunkPrivacy) return;
  const key = 'funk_privacy_v1';
  const duration = 180 * 86400000;
  const purposes = ['analytics','performance','ads','personalization'];
  const gpc = () => navigator.globalPrivacyControl === true;
  const empty = () => ({analytics:false, performance:false, ads:false, personalization:false});
  const safePage = !/^\/(?:codes\/review|community\/(?:review|admin))/.test(location.pathname) &&
    !Array.from(new URLSearchParams(location.search).keys()).some(k => /token|pass|key|code|secret|email|player|shift|name|auth/i.test(k)) &&
    !/[?=&]|token|secret|@/.test(location.hash);
  let transient = null;
  function parse(value) {
    try {
      const d = JSON.parse(value);
      if (d?.version === 1 && Number.isSafeInteger(d.at) && d.at <= Date.now() &&
          Date.now() - d.at < duration && purposes.every(k => typeof d[k] === 'boolean')) return d;
    } catch {}
    return null;
  }
  function read() {
    if (transient) return parse(JSON.stringify(transient));
    try { return parse(localStorage.getItem(key)); } catch { return null; }
  }
  function effective(d) {
    const v = empty();
    if (d && safePage) {
      v.analytics = d.analytics;
      v.performance = d.performance;
      v.ads = d.ads && v.analytics && !gpc();
      v.personalization = d.personalization && v.ads;
    }
    return v;
  }
  let saved = read(), allowed = empty(), expiry, beacon;
  const callbacks = new Set();
  // After withdrawal Cloudflare's already running script may try a final visibility beacon.
  // Intercept only the two RUM destinations, never application or form traffic.
  function protectRUM() {
    if (!navigator.sendBeacon) return;
    const send = navigator.sendBeacon.bind(navigator);
    try {
      navigator.sendBeacon = function (url, body) {
        if (!allowed.performance) {
          const target = new URL(url, location.href);
          if ((target.origin === location.origin || target.hostname === 'cloudflareinsights.com') &&
              /^\/cdn-cgi\/rum\/?$/.test(target.pathname)) return true;
        }
        return send(url, body);
      };
    } catch { /* Some browsers make navigator properties read-only. */ }
  }
  function rum() {
    if (beacon || !allowed.performance) return;
    // During a rollout an old edge response can still contain the automatic snippet.
    if (document.querySelector('script[src^="https://static.cloudflareinsights.com/beacon.min.js"]')) return;
    protectRUM();
    beacon = document.createElement('script');
    beacon.type = 'module';
    beacon.referrerPolicy = 'no-referrer';
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.setAttribute('data-cf-beacon', JSON.stringify({token:'1f8e9e77cad645d8940a7c98fff1044e',spa:false}));
    document.head.appendChild(beacon);
  }
  function forgetCookies(removeAnalytics, removeAds) {
    try {
      for (const pair of document.cookie.split(';')) {
        const name=pair.split('=')[0].trim();
        if (!(removeAnalytics && /^_(ga(?:_[A-Za-z0-9_]+)?|gid|gat(?:_[A-Za-z0-9_-]+)?)$/.test(name)) &&
            !(removeAds && /^_g(?:cl|ac)_[A-Za-z0-9_-]+$/.test(name))) continue;
        const parts=location.hostname.split('.');
        for (const domain of ['',location.hostname,parts.slice(-2).join('.')]) {
          document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax' + (domain ? '; Domain=' + domain : '');
        }
      }
    } catch {}
  }
  function apply(next, explicit) {
    const previous=allowed;
    saved=next;
    allowed=effective(next);
    if (!next?.analytics && (explicit || previous.analytics)) {
      try { localStorage.removeItem('funk_cta_counts_v1'); } catch {}
    }
    // A visitor can withdraw from a private link too. Skip measurement there,
    // but clear cookies based on the actual choice, independent of this page.
    const clearAnalytics = !next?.analytics && (explicit || previous.analytics);
    const clearAds = (!next?.ads || !next?.analytics || gpc()) && (explicit || previous.ads || gpc());
    if (clearAnalytics || clearAds) forgetCookies(clearAnalytics, clearAds);
    clearTimeout(expiry);
    if (saved) expiry=setTimeout(sync, Math.max(20,Math.min(2000000000, saved.at + duration - Date.now() + 5)));
    for (const fn of callbacks) fn({...allowed});
    rum();
  }
  const copy = {
    en: {
      settings:'Privacy choices', title:'Your privacy choices', intro:'Use all the tools with or without measurement. Choose what may run on this browser. Optional categories start off.',
      labels:['Site analytics','Performance','Ad measurement','Personalized ads'],
      info:[
        'Google Analytics uses cookies for visits, clicks, searches, videos, forms and downloads. We count clicks locally and forward click categories to Plausible if present.',
        'Cloudflare Web Analytics measures page speed and traffic, including the page and device type, without analytics cookies.',
        'Allow Google advertising cookies and sending ad-related data to Google for measurement. Requires site analytics.',
        'Allow Google to use activity for personalized ads. Requires ad measurement.'
      ],
      accept:'Accept all', reject:'Reject all', save:'Save choices', close:'Dismiss privacy choices', customize:'Customize', brief:'With your permission, Google Analytics and Cloudflare measure visits and performance. Google can use cookies and data for ad measurement and personalized ads. Optional measurement stays off until you choose. You can change your mind anytime.', details:'How data is used',
      detail:'Martin Wenn operates FunkYouSHiFT. Choices are stored here for 180 days. Reopen Privacy choices to withdraw anytime. Service storage for features you request, traffic security and web hosting still operate. Vendors receive network and device information and may process it in the US. Google may retain event data for 2 months and user data for 14 months, renewed on use. Withdrawal applies going forward. External editors, videos and previews use separate services.',
      gpc:'Global Privacy Control is on. Advertising stays off.', limited:'Accept available', temporary:'Storage unavailable. Choice applies on this page only.', contact:'Contact', google:'Google privacy', cf:'Cloudflare privacy'
    },
    de: {
      settings:'Datenschutz',title:'Ihre Datenschutzauswahl',intro:'Alle Tools funktionieren auch ohne Messung. Wählen Sie die Zwecke für diesen Browser. Freiwillige Optionen sind zunächst aus.',
      labels:['Websiteanalyse','Leistung','Werbemessung','Personalisierte Werbung'],
      info:['Google Analytics nutzt Cookies für Besuche, Klicks, Suchen, Videos, Formulare und Downloads. Wir zählen Klicks lokal und senden Klickkategorien an Plausible, falls eingebunden.',
        'Cloudflare Web Analytics misst Ladezeit und Zugriffe mit Seite und Gerätetyp, ohne Analyse-Cookies.',
        'Google darf Werbe-Cookies nutzen und werbebezogene Daten zur Messung erhalten. Erfordert Websiteanalyse.',
        'Google darf Aktivitäten zur Personalisierung von Werbung nutzen. Erfordert Werbemessung.'],
      accept:'Alle akzeptieren',reject:'Alle ablehnen',save:'Auswahl speichern',close:'Datenschutzauswahl ausblenden',customize:'Anpassen',brief:'Mit Ihrer Erlaubnis messen Google Analytics und Cloudflare Besuche und Leistung. Google kann Cookies und Daten für Werbemessung und personalisierte Werbung verwenden. Die freiwillige Messung bleibt bis zu Ihrer Wahl aus. Sie können Ihre Wahl jederzeit ändern.',details:'Wie Daten verwendet werden',
      detail:'Martin Wenn betreibt FunkYouSHiFT. Wir speichern Ihre Auswahl hier für 180 Tage. Unter Datenschutz können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Speicherung für angeforderte Funktionen, Sicherheit und Hosting bleiben aktiv. Anbieter erhalten Netzwerk- und Gerätedaten und können sie in den USA verarbeiten. Google kann Ereignisdaten 2 Monate und Nutzerdaten 14 Monate speichern. Weitere Nutzung erneuert die Frist. Externe Editoren, Videos und Vorschauen verwenden eigene Dienste.',
      gpc:'Global Privacy Control ist aktiv. Werbung bleibt aus.',limited:'Verfügbare akzeptieren',temporary:'Speichern nicht möglich. Die Auswahl gilt nur für diese Seite.',contact:'Kontakt',google:'Datenschutz bei Google',cf:'Datenschutz bei Cloudflare'
    },
    fr: {
      settings:'Confidentialité',title:'Vos choix de confidentialité',intro:'Tous les outils fonctionnent sans mesure. Choisissez les usages permis dans ce navigateur. Les options facultatives sont décochées au départ.',
      labels:['Analyse du site','Performance','Mesure publicitaire','Publicités personnalisées'],
      info:['Google Analytics utilise des témoins pour mesurer les visites, clics, recherches, vidéos, formulaires et téléchargements. Nous comptons les clics localement et transmettons les catégories à Plausible si présent.',
        'Cloudflare Web Analytics mesure la vitesse et les visites avec la page et le type d’appareil sans témoins analytiques.',
        'Autoriser les témoins publicitaires de Google et l’envoi à Google de données liées aux annonces pour la mesure. Nécessite l’analyse du site.',
        'Autoriser Google à personnaliser les annonces selon votre activité. Nécessite la mesure publicitaire.'],
      accept:'Tout accepter',reject:'Tout refuser',save:'Enregistrer',close:'Masquer les choix de confidentialité',customize:'Personnaliser',brief:'Avec votre permission, Google Analytics et Cloudflare mesurent les visites et la performance. Google peut utiliser des témoins et des données pour mesurer et personnaliser les annonces. Ces options restent inactives sans votre accord. Vous pouvez changer d’avis en tout temps.',details:'Utilisation des données',
      detail:'Martin Wenn exploite FunkYouSHiFT. Vos choix sont conservés ici pendant 180 jours. Vous pouvez les retirer pour l’avenir sous Confidentialité. Le stockage nécessaire aux fonctions demandées, la sécurité et l’hébergement continuent. Les fournisseurs reçoivent des données sur la connexion et l’appareil et peuvent les traiter aux États-Unis. Google peut conserver les événements 2 mois et les données utilisateur 14 mois, période renouvelée à chaque utilisation. Les éditeurs externes, vidéos et aperçus utilisent d’autres services.',
      gpc:'Global Privacy Control est actif. La publicité reste désactivée.',limited:'Accepter les options permises',temporary:'Stockage indisponible. Ce choix vaut uniquement sur cette page.',contact:'Contact',google:'Confidentialité Google',cf:'Confidentialité Cloudflare'
    }
  };
  let lang=(navigator.language || 'en').slice(0,2).toLowerCase();
  if (!Object.hasOwn(copy,lang)) lang='en';
  const host=document.createElement('div');
  host.id='funk-privacy';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`
    <style>
    :host{all:initial;display:block;position:fixed;z-index:2147483500;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));font:14px/1.45 system-ui,sans-serif;color:#eaf2f9;color-scheme:dark}
    *{box-sizing:border-box} [hidden]{display:none!important}
    section{background:#101b26;border:1px solid #466175;border-radius:17px;width:min(510px,calc(100vw - 24px));box-shadow:0 14px 55px #0008;display:flex;flex-direction:column;max-height:86vh;max-height:86dvh}
    h2{font-size:1.25rem;margin:0;line-height:1.2;flex:1}header,footer{display:flex;align-items:center;gap:8px;padding:14px 17px}
    header{border-bottom:1px solid #355066}footer{border-top:1px solid #355066;flex-wrap:wrap}
    article{padding:12px 17px;overflow:auto;overscroll-behavior:contain}
    label{display:flex;gap:12px;align-items:flex-start;cursor:pointer;margin:10px 0}
    label strong{display:block;color:#83e9d4;font-size:14px;margin-bottom:2px}
    span{color:#cad7e4;font-size:13px} input{accent-color:#72e5cd;flex:none;width:19px;height:19px;margin:3px 0}
    label:has(:disabled){cursor:default}label:has(:disabled) strong{color:#c0c9d1}
    p{margin:0 0 8px}a{color:#98eaff}a,p{overflow-wrap:anywhere}
    button,select{color:#f4f9fc;background:#172c3d;border:1px solid #55758b;font:600 13px system-ui,sans-serif;cursor:pointer;border-radius:9px;padding:8px}
    footer button{min-height:43px;flex:1 0 28%;border-color:#79d9c9}
    button:hover,select:hover{background:#20485a}summary{cursor:pointer;color:#ffd273;font-weight:600}details p{font-size:13px;margin-top:8px}
    :focus-visible{outline:3px solid #ffd273;outline-offset:2px}
    #reopen{border-radius:20px;box-shadow:0 2px 8px #0006;padding:7px 12px;font-size:12px}
    #notice{color:#ffda8a;margin-top:10px}#notice:empty{display:none}
    #close{font-size:20px;line-height:1;padding:5px 8px}#temporary{background:#142434;padding:8px;border-radius:8px;max-width:240px}
    @media(min-width:900px){:host{left:auto;right:18px}}
    @media(max-width:480px){section{max-height:80vh;max-height:80dvh}header,footer{padding:10px 12px}article{padding:10px 13px}footer button{flex-basis:43%}h2{font-size:17px}}
    </style>
    <button type="button" id="reopen" aria-expanded="false" aria-controls="panel"></button>
    <div id="temporary" role="status" hidden></div>
    <section id="panel" role="dialog" aria-labelledby="title" hidden>
      <header><h2 id="title" tabindex="-1"></h2>
        <select aria-label="Language · Sprache · Langue" id="lang"><option value="en">EN</option><option value="de">DE</option><option value="fr">FR</option></select>
        <button id="close" type="button">×</button>
      </header>
      <article tabindex="0"><p id="brief"></p><p id="intro"></p><div id="options"></div><p id="notice"></p>
        <details><summary id="details"></summary><p id="detail"></p>
          <a id="policies" href="/privacy/">Privacy · Datenschutz · Confidentialité</a> · <a id="contact" href="mailto:m0dmacks@gmail.com"></a> ·
          <a id="google" target="_blank" rel="noopener noreferrer" href="https://policies.google.com/technologies/partner-sites"></a> ·
          <a id="cf" target="_blank" rel="noopener noreferrer" href="https://www.cloudflare.com/privacypolicy/"></a>
        </details>
      </article>
      <footer><button id="reject" type="button"></button><button id="accept" type="button"></button><button id="customize" type="button"></button><button id="save" type="button"></button></footer>
    </section>`;
  const el = id => root.getElementById(id);
  purposes.forEach(k=>{
    const label=document.createElement('label');
    label.innerHTML='<input type="checkbox" id="'+k+'"><span><strong></strong><span></span></span>';
    el('options').appendChild(label);
  });
  function dependencies(){
    el('ads').disabled=gpc() || !el('analytics').checked;
    if(el('ads').disabled) el('ads').checked=false;
    el('personalization').disabled=!el('ads').checked;
    if(el('personalization').disabled) el('personalization').checked=false;
  }
  function translate(){
    const t=copy[lang];
    host.lang=lang;
    el('lang').value=lang;
    el('close').setAttribute('aria-label',t.close);
    el('reopen').textContent=t.settings;
    for(const k of ['title','intro','brief','customize','save','reject','details','detail','contact','google','cf','temporary']) el(k).textContent=t[k];
    el('notice').textContent=gpc()?t.gpc:'';
    el('accept').textContent=gpc()?t.limited:t.accept;
    purposes.forEach((k,i)=>{
      const span=el(k).nextElementSibling;
      span.firstElementChild.textContent=t.labels[i];
      span.lastElementChild.textContent=t.info[i];
    });
    dependencies();
  }
  function customize(show) {
    el('brief').hidden=el('customize').hidden=show;
    el('options').hidden=el('intro').hidden=el('save').hidden=!show;
    root.querySelector('article').scrollTop=0;
  }
  el('customize').onclick=()=>{customize(true);el('analytics').focus({preventScroll:true});};
  function open(focus=true){
    customize(focus);
    for(const k of purposes) el(k).checked=Boolean(saved?.[k]);
    el('temporary').hidden=true;
    el('reopen').hidden=true;
    el('reopen').setAttribute('aria-expanded','true');
    el('panel').hidden=false;
    root.querySelector('article').scrollTop=0;
    translate();
    if(focus) el('title').focus({preventScroll:true});
  }
  function close(focus=true){
    el('panel').hidden=true;
    el('reopen').hidden=false;
    el('reopen').setAttribute('aria-expanded','false');
    if(focus) el('reopen').focus({preventScroll:true});
  }
  function choose(mode){
    const d={version:1,at:Date.now()};
    for(const k of purposes) d[k]= mode==='accept' || (mode==='save' && el(k).checked);
    if(gpc() || !d.analytics) d.ads=false;
    if(!d.ads) d.personalization=false;
    try {
      localStorage.setItem(key,JSON.stringify(d));
      transient=null;
    } catch {
      // Do not revive an earlier grant if a quota error prevents saving withdrawal.
      try { localStorage.removeItem(key); } catch {}
      transient=d;
      el('temporary').hidden=false;
      setTimeout(()=>{el('temporary').hidden=true;},7000);
    }
    apply(d,true);
    close();
  }
  function sync(){
    const next=read();
    const changed=JSON.stringify(saved)!==JSON.stringify(next);
    apply(next,false);
    if (changed) next ? close(false) : open(false);
  }
  for (const id of ['accept','reject','save']) el(id).onclick=()=>choose(id);
  el('options').onchange=dependencies;
  el('lang').onchange=()=>{lang=el('lang').value;translate();};
  el('reopen').onclick=()=>open();
  el('close').onclick=()=>close();
  root.addEventListener('keydown',e=>{if(e.key==='Escape' && !el('panel').hidden){e.preventDefault();close();}});
  window.addEventListener('storage',e=>{ if(e.key===key || e.key===null){ transient=null; sync(); } });
  window.addEventListener('pageshow',e=>{ if(e.persisted)sync(); });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
  document.body.appendChild(host);
  translate();
  if(!saved) open(false);
  window.FunkPrivacy=Object.freeze({
    open:()=>open(),
    allows:k=>purposes.includes(k) && allowed[k],
    subscribe(fn){callbacks.add(fn); fn({...allowed});}
  });
  apply(saved,false);
})();
