/* Optional page appearance and translations for the lobby and request controls.
   Catalog item names and community submissions remain in their source language. */
(() => {
  const de=new Map(Object.entries({
    'Language':'Sprache','Winter theme':'Winterdesign','Falling snow':'Fallender Schnee','Skip to lobbies':'Zu den Lobbys springen',
    'Tools':'Werkzeuge','BL4 library':'BL4-Bibliothek','Builds':'Builds','Global Leaderboard':'Globale Rangliste',
    'Discord':'Discord','Live AFK lobbies':'Live-AFK-Lobbys','Connecting…':'Verbindung wird hergestellt …',
    'Lobby API':'Lobby-API','For developers':'Für Entwickler','Public lobby API':'Öffentliche Lobby-API',
    'List live BL4 AFK lobbies in your Discord bot or website with this JSON feed. Use AFK Player below to let guests customize a visit. Both are open to everyone.':'Zeige mit diesem JSON-Feed aktive BL4-AFK-Lobbys in deinem Discord-Bot oder auf deiner Website. Mit der AFK-Spielersteuerung unten können Gäste ihren Besuch anpassen. Beides ist frei zugänglich.',
    'Copy URL':'URL kopieren','Copy example':'Beispiel kopieren',
    'Choose community gear when the host accepts item codes. Use api.communityCodes(build) to verify and load the selected set.':'Wähle Community-Ausrüstung, wenn der Host Item-Codes akzeptiert. Prüfe und lade das gewählte Set mit api.communityCodes(build).',
    'Response fields and refresh timing':'Antwortfelder und Aktualisierung',
    'A successful response includes':'Eine erfolgreiche Antwort enthält','and the array':'und das Array',
    '. An empty array means no public lobbies are listed.':'. Ein leeres Array bedeutet, dass keine öffentlichen Lobbys gelistet sind.',
    'Discord Gateway intents ↗':'Discord-Gateway-Intents ↗',
    'The host’s SHiFT name. Display it as plain text and disable Discord mentions.':'Der SHiFT-Name des Hosts. Zeige ihn als reinen Text an und deaktiviere Discord-Erwähnungen.',
    'Default boosts and loot targets. An empty list can still allow custom requests.':'Standardboni und angestrebte Loot-Mengen. Auch bei leerer Liste können eigene Anfragen möglich sein.',
    'Host-reported loot type, when available. Treat missing or unknown labels as unverified.':'Loot-Typ laut Host, falls angegeben. Fehlende oder unbekannte Angaben gelten als ungeprüft.',
    "AFK Player for your website":"AFK-Spielersteuerung für deine Website",
    "Self-hosted controller":"Selbst gehostete Steuerung",
    "Use the complete lobby list, loot preview and visit form. Edit the HTML, CSS and JavaScript to match your site.":"Nutze die komplette Lobbyliste, Beutevorschau und Besuchseinstellungen. Passe HTML, CSS und JavaScript an deine Website an.",
    "Download controller ZIP":"Steuerung als ZIP laden",
    "JavaScript SDK":"JavaScript-SDK",
    "Build your own controls with a browser module. The example lets players choose a level, select items or do both.":"Erstelle deine eigenen Steuerelemente mit einem Browsermodul. Im Beispiel können Spieler ein Level, Gegenstände oder beides auswählen.",
    "Download SDK ZIP":"SDK als ZIP laden",
    "Optional builds and guest settings. Use the AFK Player SDK to customize visits on your own site.":"Optionale Builds und Gasteinstellungen. Mit dem AFK-Spieler-SDK lassen sich Besuche auf deiner Website anpassen.",
    "SDK calls and guest settings":"SDK-Aufrufe und Gasteinstellungen",
    "Import the module from your own site. Use the selected host’s limits and only submit after a player confirms.":"Importiere das Modul von deiner Website. Beachte die Limits des ausgewählten Hosts und sende die Anfrage erst nach Bestätigung des Spielers.",
    "Copy SDK code":"SDK-Code kopieren",
    "Load selectable builds for the chosen host. Pass hunter and buildId together when submitting a build.":"Lade wählbare Builds des Hosts. Übermittle hunter und buildId gemeinsam bei einer Build-Anfrage.",
    "Read the host’s loot preview on demand. Use lootPreview.previewId and start at page zero.":"Lade die Beutevorschau des Hosts bei Bedarf. Nutze lootPreview.previewId und beginne mit Seite null.",
    "Both downloads run on your own website. No approval, API key, backend, iframe or backlink is required.":"Beide Downloads laufen auf deiner Website. Du brauchst weder Freischaltung noch API-Schlüssel, Backend, iFrame oder Rücklink.",
    "When a host accepts custom items, both downloads include the compact loot catalog. Browse 100 items per page by default, switch to 25, 50 or 200, and tap a card to enlarge it.":"Beide Downloads enthalten den kompakten Beutekatalog für Hosts, die eigene Gegenstände erlauben. Standardmäßig siehst du 100 Gegenstände pro Seite. Wähle bei Bedarf 25, 50 oder 200 und tippe zum Vergrößern auf eine Karte.",
    "Set up the controller or SDK":"Steuerung oder SDK einrichten",
    "Publish the files":"Dateien veröffentlichen",
    "Extract either ZIP and upload the contents of public/ to a folder on your HTTPS site. Keep the files together. Open index.html to browse lobbies and send guest requests.":"Entpacke eines der ZIPs und lade den Inhalt von public/ in einen Ordner deiner HTTPS-Website hoch. Lass die Dateien zusammen. Öffne index.html, um Lobbys anzusehen und Gastanfragen zu senden.",
    "Customize your interface":"Oberfläche anpassen",
    "Edit index.html, controller.css and controller.js for the full controller. For your own interface, import afk-player.js and use example.js as a starting point.":"Passe index.html, controller.css und controller.js für die komplette Steuerung an. Für deine eigene Oberfläche importiere afk-player.js und nutze example.js als Vorlage.",
    "Test locally (optional)":"Lokal testen (optional)",
    "With Python installed, run this command in the extracted folder and open http://127.0.0.1:8000/. The example uses live lobbies. Only send a request if you intend to join.":"Wenn Python installiert ist, führe diesen Befehl im entpackten Ordner aus und öffne http://127.0.0.1:8000/. Das Beispiel nutzt aktive Lobbys. Sende nur dann eine Anfrage, wenn du beitreten möchtest.",
    "Already hosting a copy? Back up your edits and update the entire public/ folder. Both ZIPs include a local copy of the catalog. Download a fresh ZIP for catalog updates.":"Hostest du schon eine Kopie? Sichere deine Änderungen und aktualisiere den gesamten Ordner public/. Beide ZIPs enthalten eine lokale Kopie des Katalogs. Lade für Katalogaktualisierungen eine neue ZIP-Datei herunter.",
    "Omit settings for host defaults. Zero skips a boost. The SDK hashes the SHiFT name in the browser and sends the choices directly to the guest API.":"Lasse Einstellungen für Host-Vorgaben weg. Null überspringt einen Boost. Das SDK bildet im Browser einen Hash des SHiFT-Namens und sendet die Auswahl direkt an die Gast-API.",
    "Each site and each IP address can submit up to six attempts per minute. Respect the host’s limits. Each accepted request is valid once for five minutes. Players still join in game.":"Pro Website und pro IP-Adresse sind sechs Versuche pro Minute möglich. Beachte die Limits des Hosts. Jede angenommene Anfrage gilt einmal für fünf Minuten. Spieler treten weiterhin im Spiel bei.",
    'Expiry time in Unix milliseconds. Hide expired rows before displaying the list.':'Ablaufzeit in Unix-Millisekunden. Blende abgelaufene Einträge vor der Anzeige aus.',
    'Wait at least 45 seconds between automatic checks, or 90 seconds when the list is empty. Share one read across channels. Back off on HTTP 429 and show an unavailable message if a read fails.':'Warte zwischen automatischen Abfragen mindestens 45 Sekunden, bei leerer Liste 90 Sekunden. Nutze eine Abfrage für alle Kanäle. Verlängere bei HTTP 429 die Pause und zeige bei Fehlern an, dass die Liste nicht verfügbar ist.',
    'Add !lobbies to a Discord.js bot':'!lobbies zu einem Discord.js-Bot hinzufügen',
    'Enable Message Content Intent in the Discord Developer Portal. Include Guilds, GuildMessages and MessageContent in your client intents. Give the bot permission to view the channel and send messages.':'Aktiviere den Message Content Intent im Discord Developer Portal. Setze im Client die Intents Guilds, GuildMessages und MessageContent. Der Bot muss den Kanal sehen und Nachrichten senden dürfen.',
    'Add this code after creating your Discord.js client named':'Erstelle zuerst deinen Discord.js-Client mit dem Namen',
    '. Then restart your bot and type':'. Füge danach diesen Code ein und starte deinen Bot neu. Gib',
    'in a server channel. Use a Node.js version supported by your Discord.js release with built-in fetch.':'in einem Serverkanal ein. Verwende eine von deiner Discord.js-Version unterstützte Node.js-Version mit integriertem fetch.',
    'Page visits':'Seitenaufrufe','Customization requests (est.)':'Anpassungsanfragen (geschätzt)',
    'Counts unavailable':'Zahlen nicht verfügbar','How we count':'So zählen wir',
    'Totals since December 21, 2026. Each page load or reload counts as a visit. Refreshing the lobby list doesn’t count. Each accepted build or settings request counts, including repeats. We used recorded page views and sampled request data for the first few days, so the request total is an estimate.':'Gesamtzahlen seit dem 21. Dezember 2026. Jeder Seitenaufruf zählt, auch beim Neuladen. Das Aktualisieren der Lobbyliste zählt nicht. Jede angenommene Anfrage für einen Build oder eigene Einstellungen zählt, auch bei Wiederholung. Für die ersten Tage liegen Seitenaufrufe und eine Stichprobe der Anfragen vor. Die Gesamtzahl der Anfragen ist deshalb ein Schätzwert.',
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
    '#api small','#api h2','#api p','#api p a','#api summary','#api dd','#api button',
    '#api h3','#api h4','#api .kits a','#api .setup strong',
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
