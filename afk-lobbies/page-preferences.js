/* Optional page appearance and translations for the lobby and request controls.
   Catalog item names and community submissions remain in their source language. */
(() => {
  const de=new Map(Object.entries({
    'Language':'Sprache','Winter theme':'Winterdesign','Falling snow':'Fallender Schnee','Skip to lobbies':'Zu den Lobbys springen',
    'Tools':'Werkzeuge','BL4 library':'BL4-Bibliothek','Builds':'Builds','Global Leaderboard':'Globale Rangliste',
    'Discord':'Discord','Live AFK lobbies':'Live-AFK-Lobbys','Connecting…':'Verbindung wird hergestellt …',
    'Lobby page visitors':'Besucher der Lobbyseite','Visitors who customized a visit':'Besucher mit angepasstem Besuch',
    'Counts unavailable':'Zahlen nicht verfügbar','How we count':'So zählen wir',
    'Since December 26, 2026, we count each browser once using a random ID saved on this device. Your first accepted build or settings request counts even if you never join the lobby. We skip browsers that block storage or opt out of tracking. The counters store no names or choices.':'Seit dem 26. Dezember 2026 erfassen wir jeden Browser einmal über eine zufällige ID auf diesem Gerät. Die erste angenommene Anfrage für einen Build oder eigene Einstellungen zählt als Anpassung, auch ohne Lobbybeitritt. Browser mit gesperrtem Speicher oder aktivem Tracking-Widerspruch werden nicht mitgezählt. Die Zähler speichern weder Namen noch gewählte Optionen.',
    'Choose a lobby, then search for the host’s SHiFT name in game. Check the boosts and loot type before joining.':'Wähle eine Lobby und suche im Spiel nach dem SHiFT-Namen des Hosts. Prüfe vorher die Boni und den Loot-Typ.',
    'Loot':'Loot','All lobbies':'Alle Lobbys','Legit':'Legit','Modded':'Modifiziert','Mixed':'Gemischt',
    'Unverified':'Ungeprüft','No loot':'Kein Loot','Refresh':'Aktualisieren',
    'Enable JavaScript to see active lobbies.':'Aktiviere JavaScript, um aktive Lobbys zu sehen.',
    'AFK community':'AFK-Community','Refresh rankings':'Rangliste aktualisieren','Ranking':'Rangliste',
    'Hosts by joins':'Hosts nach Beitritten','Hosts by saved runs':'Hosts nach gespeicherten Durchläufen',
    'Hosts by items submitted':'Hosts nach abgegebenen Items','Visitors by hosts visited':'Besucher nach besuchten Hosts',
    'Hosts appear here once their ranking is linked to a public SHiFT name. Hidden or unlinked names are omitted, so rank numbers may skip. Hosts can still see their standings in MSBT.':'Hosts erscheinen hier, sobald ihre Rangliste mit einem öffentlichen SHiFT-Namen verknüpft ist. Ausgeblendete oder nicht verknüpfte Namen fehlen, daher können Rangnummern übersprungen werden. Hosts sehen ihre Platzierung weiterhin in MSBT.',
    'Hosting? On the PC, open AFK Lobby, set your public SHiFT name if it differs from your platform name, then open Global Leaderboard and choose Show until hidden. Listing a public lobby can also link your name. An explicit hide choice stays in effect.':'Du hostest? Öffne am PC die AFK-Lobby und trage deinen öffentlichen SHiFT-Namen ein, falls er vom Plattformnamen abweicht. Öffne dann die globale Rangliste und wähle die dauerhafte Anzeige. Auch das öffentliche Auflisten einer Lobby kann deinen Namen verknüpfen. Eine ausdrückliche Ausblendung bleibt wirksam.',
    'Visitors can use this same browser to check or withdraw their public name. Sharing activates after a matching join and lasts 30 days. A matching visit does not verify account ownership.':'Besucher können ihren öffentlichen Namen in demselben Browser prüfen oder zurückziehen. Die Freigabe wird nach einem passenden Beitritt aktiviert und gilt 30 Tage. Ein passender Besuch bestätigt nicht den Kontoinhaber.',
    'Manage visitor name':'Besuchernamen verwalten','Check status':'Status prüfen',
    'Withdraw public name':'Öffentlichen Namen zurückziehen','Guest request · MSBT':'Gastanfrage · MSBT',
    'Choose my build':'Meinen Build auswählen','Customize my visit':'Besuch anpassen','Host':'Host',
    'Your exact SHiFT display name':'Dein genauer SHiFT-Anzeigename',
    'Vault Hunter':'Kammer-Jäger','Build':'Build','Choose a build':'Build auswählen',
    'Host default · no build request':'Host-Standard · keine Build-Anfrage',
    'Customize this visit':'Diesen Besuch anpassen','Skip all optional boosts':'Alle optionalen Boni überspringen',
    'Loot only':'Nur Loot','Skip progression boosts':'Fortschrittsboni überspringen',
    'Reset to host defaults':'Auf Host-Standard zurücksetzen','Character level':'Charakterstufe',
    'Specialization level':'Spezialisierungsstufe','Active Vault Card level':'Stufe der aktiven Tresorkarte',
    'Mayhem rank':'Mayhem-Rang','UVHM tier':'UVHM-Stufe','Item level':'Item-Stufe',
    'Loot quantity':'Loot-Menge','Custom item codes':'Eigene Item-Codes','Host default':'Host-Standard',
    'Default off':'Standard aus','Default on':'Standard an','On':'An','Skip':'Überspringen',
    'Browse loot catalog':'Loot-Katalog öffnen','One encoded @U code per line':'Ein kodierter @U-Code pro Zeile',
    'Builds by class':'Builds nach Klasse','Random per visit':'Zufällig pro Besuch',
    'Fixed build':'Fester Build','No build':'Kein Build','Choose build & settings':'Build und Einstellungen wählen',
    'Choose build & settings ':'Build und Einstellungen wählen ','Choose build & settings ·':'Build und Einstellungen wählen ·',
    'Choose build & settings…':'Build und Einstellungen wählen …',
    'Choose build':'Build wählen',
    'Close':'Schließen','Send request':'Anfrage senden','Loading available builds…':'Verfügbare Builds werden geladen …',
    'Sending your request…':'Anfrage wird gesendet …','Loot skipped':'Loot übersprungen',
    'Exact SHiFT display name':'Genauer SHiFT-Anzeigename',
    'Send your request':'Sende deine Anfrage','before joining':'vor dem Beitritt',
    '. It applies to your next matching visit to this lobby within five minutes. If unavailable, the host’s defaults apply.':'. Sie gilt für deinen nächsten passenden Besuch dieser Lobby innerhalb von fünf Minuten. Falls sie nicht verfügbar ist, gilt der Host-Standard.',
    'Match capitalization exactly. Names are unverified. This page sends a lobby-specific hash with your choices. Your name stays in this browser unless you opt into public rankings below.':'Achte auf die genaue Groß- und Kleinschreibung. Namen sind ungeprüft. Diese Seite sendet einen lobbybezogenen Hash mit deiner Auswahl. Dein Name bleibt im Browser, außer du stimmst der öffentlichen Rangliste zu.',
    'Yes, share my name':'Ja, meinen Namen teilen','Stay anonymous':'Anonym bleiben',
    'Show':'Zeige','on the Global Leaderboard?':'in der globalen Rangliste?',
    'Join normally for host defaults. To customize, leave unchanged fields blank or choose any value up to the guest maximum, even if the default is off. Use 0 to skip a boost or loot. Locked host settings still apply.':'Beim normalen Beitritt gelten die Host-Standards. Lass unveränderte Felder leer oder wähle einen Wert bis zum Gastmaximum. Mit 0 überspringst du einen Bonus oder Loot. Gesperrte Host-Einstellungen gelten weiterhin.',
    'Hosts report their own offers. Item legitimacy and open slots are unverified. Ended sessions may remain visible briefly.':'Hosts melden ihre Angebote selbst. Item-Legitimität und freie Plätze sind ungeprüft. Beendete Sitzungen können kurz sichtbar bleiben.',
    'Borderlands 4 tools ↗':'Borderlands-4-Werkzeuge ↗',
    'Customize your visit, or join as usual for these defaults.':'Passe deinen Besuch an oder tritt mit diesen Standards bei.',
    'Host defaults':'Host-Standards','Reload builds':'Builds neu laden',
    'Browse BL4 gear':'BL4-Ausrüstung durchsuchen','Find players on Discord':'Spieler auf Discord finden',
    'Data saver is on. Use Refresh for the latest listings.':'Datensparmodus ist aktiv. Aktualisiere die Liste bei Bedarf.',
    'Updates paused after five minutes of inactivity. Use Refresh to resume.':'Updates nach fünf Minuten Inaktivität pausiert. Aktualisiere zum Fortsetzen.',
    'Checks for updates every 45 seconds.':'Prüft alle 45 Sekunden auf Updates.',
    'Checks for hosts every 90 seconds.':'Sucht alle 90 Sekunden nach Hosts.',
    'Automatic retries slow down while the directory is unavailable.':'Bei nicht verfügbarem Verzeichnis erfolgen automatische Versuche seltener.',
    'Checking for renewals before listings expire.':'Prüft vor Ablauf auf Verlängerungen.',
  }));
  const language=document.getElementById('pageLanguage'), winter=document.getElementById('winterTheme');
  const snowToggle=document.getElementById('winterSnowfall'), snowOption=document.getElementById('snowfallOption');
  let lang='en';
  try {
    lang=localStorage.getItem('afkLanguage')==='de'?'de':'en';
    winter.checked=localStorage.getItem('afkWinter')==='true';
    snowToggle.checked=localStorage.getItem('afkSnowfall')!=='false';
  } catch {}
  language.value=lang;
  const snowfall=document.querySelector('.winter-snow');
  function applyWinter() {
    document.body.classList.toggle('winter',winter.checked);
    document.body.classList.toggle('snowfall-enabled',winter.checked && snowToggle.checked);
    snowOption.hidden=!winter.checked;
    if (!snowfall) return;
    snowfall.replaceChildren();
    if (!winter.checked || !snowToggle.checked) return;
    const flakes=document.createDocumentFragment();
    const count=56;
    for (let index=0;index<count;index++) {
      const flake=document.createElement('span');
      const duration=9+(index*7)%10;
      const snowflake=index%4===0;
      flake.className='winter-flake'+(snowflake?'':' dot');
      if (snowflake) flake.textContent='❄︎';
      flake.style.setProperty('--x',((index*37+11)%100)+'%');
      flake.style.setProperty('--size',(snowflake?16+index%7:4+index%5)+'px');
      flake.style.setProperty('--opacity',String(.55+(index%5)*.07));
      flake.style.setProperty('--duration',duration+'s');
      // Spread the first frame across the viewport immediately.
      flake.style.setProperty('--delay',-(index/count*duration)+'s');
      flake.style.setProperty('--drift',((index*11)%90-45)+'px');
      flakes.append(flake);
    }
    snowfall.append(flakes);
  }
  applyWinter();
  // Capture only static controls. Names, build labels and catalog content are
  // supplied by users or services and must retain their original spelling.
  const selectors=[
    '.page-options label','.activity dt','.activity summary','.activity p','.skip','nav .bar a:not(.logo)','header h1','.intro',
    '.tools label','#filter option','#refresh','#hintStatic',
    '.leader-head small','.leader-head h2','#leaderRefresh',
    'label[for="leaderMetric"]','#leaderMetric option','#leaderboard > p','.privacy summary','.privacy > p',
    '.privacy form label','#checkName','#withdrawName','footer p','footer a',
    '#picker > small','#pickInfo','#pickInfo strong','#pickFields > label',
    '#nameHelp','#shareYes','#shareNo','#buildFields > label','#settings > h3',
    '#settings > .note','#skipAll','#lootOnly','#skipProgress','#defaults',
    '#dismiss','#retry','#send'
  ];
  const nodes=[];
  for (const el of document.querySelectorAll(selectors.join(','))) {
    for (const node of el.childNodes) {
      if (node.nodeType!==Node.TEXT_NODE) continue;
      const original=node.data, key=original.trim();
      if (de.has(key)) nodes.push({node,original,key});
    }
  }
  function applyLanguage() {
    document.documentElement.lang=lang;
    for (const {node,original,key} of nodes)
      if (node.isConnected) node.data=lang==='de' ? original.replace(key,de.get(key)) : original;
  }
  language.addEventListener('change',()=>{
    lang=language.value==='de'?'de':'en';
    try {localStorage.setItem('afkLanguage',lang);} catch {}
    applyLanguage();
  });
  winter.addEventListener('change',()=>{
    applyWinter();
    try {localStorage.setItem('afkWinter',String(winter.checked));} catch {}
  });
  snowToggle.addEventListener('change',()=>{
    applyWinter();
    try {localStorage.setItem('afkSnowfall',String(snowToggle.checked));} catch {}
  });
  applyLanguage();
})();
