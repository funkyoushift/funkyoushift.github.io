/* Optional page appearance and translations for the lobby and request controls.
   Catalog item names and community submissions remain in their source language. */
(() => {
  const de=new Map(Object.entries({
    'Language':'Sprache','Winter theme':'Winterdesign','Falling snow':'Fallender Schnee','Skip to lobbies':'Zu den Lobbys springen',
    'Tools':'Werkzeuge','BL4 library':'BL4-Bibliothek','Builds':'Builds','Global Leaderboard':'Globale Rangliste',
    'Discord':'Discord','Live AFK lobbies':'Live-AFK-Lobbys','Connecting…':'Verbindung wird hergestellt …',
    'Lobby API':'Lobby-API','For developers':'Für Entwickler','Public lobby API':'Öffentliche Lobby-API',
    "Build your own BL4 lobby list, Discord bot or visit form. Use these public endpoints for free. No download, API key, approval, iframe or backlink is required.":"Erstelle deine eigene BL4-Lobbyliste, deinen Discord-Bot oder ein Besuchsformular. Die öffentlichen Endpunkte sind kostenlos. Du brauchst weder Download noch API-Schlüssel, Freischaltung, iFrame oder Rücklink.",
    "Live lobbies and host limits":"Live-Lobbys und Host-Limits",
    "Live item catalog":"Live-Itemkatalog",
    "Guest request":"Gastanfrage",
    "Connect your website":"Website verbinden",
    "Choose an open lobby":"Offene Lobby wählen",
    "Read lobbies from the first endpoint. Hide expired entries and show the host’s SHiFT name. Offer customization only for a current lobbyId with limits or selectable builds.":"Lies lobbies vom ersten Endpunkt. Blende abgelaufene Einträge aus und zeige den SHiFT-Namen des Hosts. Biete Anpassungen nur bei aktueller lobbyId mit Limits oder wählbaren Builds an.",
    "Build the controls from limits":"Steuerelemente aus limits erstellen",
    "Use offers for defaults and limits for allowed choices. If limits.level is 40, the level picker allows 0 through 40. If level is missing, hide it. Load items only when limits.serials allows custom codes.":"Nutze offers für Vorgaben und limits für erlaubte Einstellungen. Bei limits.level gleich 40 sind Level von 0 bis 40 erlaubt. Fehlt level, blende die Auswahl aus. Lade Items nur, wenn limits.serials eigene Codes erlaubt.",
    "Send once after the player confirms":"Erst nach Bestätigung einmal senden",
    "Hash the exact SHiFT name in the browser. Send the lobby ID, hash and choices as JSON. Show the response deadline and remind the player to join that host in game.":"Bilde im Browser einen Hash des exakten SHiFT-Namens. Sende Lobby-ID, Hash und Auswahl als JSON. Zeige die Frist aus der Antwort und erinnere den Spieler daran, diesem Host im Spiel beizutreten.",
    "Host settings and allowed ranges":"Host-Einstellungen und Wertebereiche",
    "These are API ceilings. Use the lower limit advertised by each host. Omit a field to keep its default. Use whole numbers. Zero skips a boost or loot. Item level starts at 1.":"Dies sind die API-Obergrenzen. Das niedrigere Limit des jeweiligen Hosts gilt. Lasse Felder für Standardwerte weg. Verwende ganze Zahlen. Null überspringt einen Boost oder die Beute. Das Item-Level beginnt bei 1.",
    "Preference":"Einstellung",
    "Setting":"Bedeutung",
    "Allowed values":"Erlaubte Werte",
    "Custom items and card images":"Eigene Items und Kartenbilder",
    "Read the items array in the version 1 catalog on demand. Display name, type, listing and level as plain text. Use card.url for a preview when present. The catalog includes both Legit and Modded listings.":"Lies das Array items im Katalog der Version 1 bei Bedarf. Zeige name, type, listing und level als reinen Text an. Nutze card.url als Vorschau, falls vorhanden. Der Katalog enthält die Kennzeichnungen Legit und Modded.",
    "Send the selected serial values in preferences.serials as a nonempty array of complete @U codes. Preserve case, order and duplicates. Honor limits.serials, which is a count or \"unlimited\".":"Sende die gewählten serial-Werte in preferences.serials als nicht leeres Array vollständiger @U-Codes. Beachte Groß- und Kleinschreibung, Reihenfolge und Duplikate. limits.serials ist eine Anzahl oder \"unlimited\".",
    "Each code allows up to limits.serial_chars characters, or 1,024 if missing. Never send serial_chars. The compact JSON array is limited to 131,072 bytes, even for unlimited hosts. The entire request may use up to 135,168 bytes.":"Pro Code sind bis zu limits.serial_chars Zeichen erlaubt, ohne Angabe 1.024. Sende serial_chars nie mit. Das kompakte JSON-Array darf auch bei unbegrenzter Anzahl höchstens 131.072 Bytes umfassen. Die gesamte Anfrage darf maximal 135.168 Bytes groß sein.",
    "An explicit loot quantity caps the number of codes. Omit loot to use a bulk allowance above 60 codes or \"unlimited\" beyond the host’s normal loot quantity. With loot set to 0, omit serials, item_level and any build.":"Eine angegebene Beutemenge begrenzt die Anzahl der Codes. Lasse loot weg, um bei mehr als 60 erlaubten Codes oder \"unlimited\" die normale Beutemenge des Hosts zu überschreiten. Bei loot gleich 0 lasse serials, item_level und Builds weg.",
    "Request format, builds and rate limits":"Anfrageformat, Builds und Anfragelimits",
    "POST JSON with Content-Type application/json. Omit cookies, authorization headers and query parameters. Include lobbyId and nameHash, plus a nonempty preferences object, a hunter and buildId pair, or both.":"Sende JSON per POST mit dem Content-Type application/json. Lasse Cookies, Autorisierungsheader und URL-Parameter weg. Sende lobbyId und nameHash zusammen mit einem nicht leeren preferences-Objekt, dem Paar hunter und buildId oder beidem.",
    "Copy the ID from the selected lobby. Never use a host name or preview ID here.":"Kopiere die ID der gewählten Lobby. Verwende hier keinen Hostnamen und keine Vorschau-ID.",
    "Use lowercase SHA-256 hex of the UTF-8 bytes of lobbyId, one newline and the trimmed SHiFT name. Preserve capitalization. Never send the plain name.":"Verwende den SHA-256-Hash der UTF-8-Bytes von lobbyId, einem Zeilenumbruch und dem getrimmten SHiFT-Namen als Hexadezimalwert in Kleinbuchstaben. Beachte die Großschreibung. Sende nie den Namen im Klartext.",
    "For a selectable build, call GET /afk/builds?lobby={lobbyId} on the lobby API host. Choose a returned hunter key and its option’s id. Send both fields at the top level. Fixed builds stay with the host.":"Rufe für wählbare Builds GET /afk/builds?lobby={lobbyId} beim Lobby-API-Host auf. Wähle einen zurückgegebenen Hunter-Schlüssel und die id seiner Option. Sende beide Felder auf oberster Ebene. Feste Builds bleiben beim Host.",
    "When offered, call GET /afk/loot-preview?lobby={previewId}&page=0 on the same host. Use lootPreview.previewId. This lists the host’s own loot pool.":"Falls verfügbar, rufe GET /afk/loot-preview?lobby={previewId}&page=0 beim selben Host mit lootPreview.previewId auf. Damit siehst du den Beutepool des Hosts.",
    "A response with ok set to true confirms acceptance. The latest request can be claimed once within five minutes. Use expiresAt in Unix milliseconds. The player still needs to join.":"Eine Antwort mit ok gleich true bestätigt die Annahme. Die letzte Anfrage lässt sich innerhalb von fünf Minuten einmal einlösen. Nutze expiresAt in Unix-Millisekunden. Der Spieler muss noch beitreten.",
    "Limit submissions to six attempts per minute per site and per IP, including rejected attempts. On 429, wait at least one minute. Never retry a submission automatically.":"Pro Website und pro IP sind sechs Versuche pro Minute erlaubt, einschließlich abgelehnter Anfragen. Warte bei 429 mindestens eine Minute. Wiederhole eine Übermittlung nie automatisch.",
    "For 400, check the host’s current limits and request fields. For 404, refresh the lobby list. For 413, reduce the request size. For 415, send JSON.":"Prüfe bei 400 die aktuellen Host-Limits und Felder. Lade bei 404 die Lobbyliste neu. Verkleinere bei 413 die Anfrage. Sende bei 415 JSON.",
    "Browser example without an SDK":"Browserbeispiel ohne SDK",
    "Use this on HTTPS or localhost. Call listHosts() to populate your host picker. Call listItems() when someone opens your catalog. Pass the chosen row, name and choices to sendVisit() only on confirmation.":"Nutze HTTPS oder localhost. Fülle mit listHosts() die Host-Auswahl. Rufe listItems() beim Öffnen des Katalogs auf. Übergib erst nach Bestätigung den gewählten Eintrag, Namen und die Auswahl an sendVisit().",
    "Optional downloads":"Optionale Downloads",
    "Both starters load the live item catalog when a player opens it. They check again on the next open after five minutes. During an outage, a labeled saved copy keeps the picker usable.":"Beide Vorlagen laden beim Öffnen den Live-Itemkatalog. Nach fünf Minuten prüfen sie beim nächsten Öffnen erneut auf Updates. Bei Ausfällen bleibt die Auswahl mit einer gekennzeichneten gespeicherten Kopie nutzbar.",
    "Already hosting an older version? Back up your edits and update the entire public/ folder once. Future catalog changes arrive automatically.":"Hostest du eine ältere Version? Sichere deine Änderungen und aktualisiere einmal den gesamten Ordner public/. Künftige Katalogänderungen kommen automatisch an.",
    "Read each host’s permissions before showing settings or builds.":"Prüfe die Freigaben des Hosts, bevor du Einstellungen oder Builds anzeigst.",
    "Show the sdu and cosmetics toggles only when the corresponding limit is true. Send true or false as a JSON boolean.":"Zeige die Schalter für sdu und cosmetics nur, wenn das jeweilige Limit true ist. Sende true oder false als JSON-Boolean.",
    "Code count set by host":"Anzahl laut Host",
    "Specialization":"Spezialisierung",
    "Vault Card level":"Kammer-Kartenlevel",
    "Cash":"Geld",
    "Keys per card":"Schlüssel pro Karte",
    "Max SDUs":"SDUs maximieren",
    "Cosmetics and skins":"Kosmetik und Skins",
    "Item codes":"Item-Codes",
    "0–9,999":"0–9.999",
    "0–10,000":"0–10.000",
    "0–2,147,483,647":"0–2.147.483.647",
    'Copy URL':'URL kopieren','Copy example':'Beispiel kopieren',
    'Choose community gear when the host accepts item codes. Use api.communityCodes(build) to verify and load the selected set.':'Wähle Community-Ausrüstung, wenn der Host Item-Codes akzeptiert. Prüfe und lade das gewählte Set mit api.communityCodes(build).',
    'Response fields and refresh timing':'Antwortfelder und Aktualisierung',
    'A successful response includes':'Eine erfolgreiche Antwort enthält','and the array':'und das Array',
    '. An empty array means no public lobbies are listed.':'. Ein leeres Array bedeutet, dass keine öffentlichen Lobbys gelistet sind.',
    'Discord Gateway intents ↗':'Discord-Gateway-Intents ↗',
    'The host’s SHiFT name. Display it as plain text and disable Discord mentions.':'Der SHiFT-Name des Hosts. Zeige ihn als reinen Text an und deaktiviere Discord-Erwähnungen.',
    'Default boosts and loot targets. An empty list can still allow custom requests.':'Standardboni und angestrebte Loot-Mengen. Auch bei leerer Liste können eigene Anfragen möglich sein.',
    'Host-reported loot type, when available. Treat missing or unknown labels as unverified.':'Loot-Typ laut Host, falls angegeben. Fehlende oder unbekannte Angaben gelten als ungeprüft.',
    "Self-hosted controller":"Selbst gehostete Steuerung",
    "Use the complete lobby list, loot preview and visit form. Edit the HTML, CSS and JavaScript to match your site.":"Nutze die komplette Lobbyliste, Beutevorschau und Besuchseinstellungen. Passe HTML, CSS und JavaScript an deine Website an.",
    "Download controller ZIP":"Steuerung als ZIP laden",
    "JavaScript SDK":"JavaScript-SDK",
    "Build your own controls with a browser module. The example lets players choose a level, select items or do both.":"Erstelle deine eigenen Steuerelemente mit einem Browsermodul. Im Beispiel können Spieler ein Level, Gegenstände oder beides auswählen.",
    "Download SDK ZIP":"SDK als ZIP laden",
    "SDK calls and guest settings":"SDK-Aufrufe und Gasteinstellungen",
    "Import the module from your own site. Use the selected host’s limits and only submit after a player confirms.":"Importiere das Modul von deiner Website. Beachte die Limits des ausgewählten Hosts und sende die Anfrage erst nach Bestätigung des Spielers.",
    "Copy SDK code":"SDK-Code kopieren",
    "Load selectable builds for the chosen host. Pass hunter and buildId together when submitting a build.":"Lade wählbare Builds des Hosts. Übermittle hunter und buildId gemeinsam bei einer Build-Anfrage.",
    "Read the host’s loot preview on demand. Use lootPreview.previewId and start at page zero.":"Lade die Beutevorschau des Hosts bei Bedarf. Nutze lootPreview.previewId und beginne mit Seite null.",
    "When a host accepts custom items, both downloads include the compact loot catalog. Browse 100 items per page by default, switch to 25, 50 or 200, and tap a card to enlarge it.":"Beide Downloads enthalten den kompakten Beutekatalog für Hosts, die eigene Gegenstände erlauben. Standardmäßig siehst du 100 Gegenstände pro Seite. Wähle bei Bedarf 25, 50 oder 200 und tippe zum Vergrößern auf eine Karte.",
    "Set up the controller or SDK":"Steuerung oder SDK einrichten",
    "Publish the files":"Dateien veröffentlichen",
    "Extract either ZIP and upload the contents of public/ to a folder on your HTTPS site. Keep the files together. Open index.html to browse lobbies and send guest requests.":"Entpacke eines der ZIPs und lade den Inhalt von public/ in einen Ordner deiner HTTPS-Website hoch. Lass die Dateien zusammen. Öffne index.html, um Lobbys anzusehen und Gastanfragen zu senden.",
    "Customize your interface":"Oberfläche anpassen",
    "Edit index.html, controller.css and controller.js for the full controller. For your own interface, import afk-player.js and use example.js as a starting point.":"Passe index.html, controller.css und controller.js für die komplette Steuerung an. Für deine eigene Oberfläche importiere afk-player.js und nutze example.js als Vorlage.",
    "Test locally (optional)":"Lokal testen (optional)",
    "With Python installed, run this command in the extracted folder and open http://127.0.0.1:8000/. The example uses live lobbies. Only send a request if you intend to join.":"Wenn Python installiert ist, führe diesen Befehl im entpackten Ordner aus und öffne http://127.0.0.1:8000/. Das Beispiel nutzt aktive Lobbys. Sende nur dann eine Anfrage, wenn du beitreten möchtest.",
    "Omit settings for host defaults. Zero skips a boost. The SDK hashes the SHiFT name in the browser and sends the choices directly to the guest API.":"Lasse Einstellungen für Host-Vorgaben weg. Null überspringt einen Boost. Das SDK bildet im Browser einen Hash des SHiFT-Namens und sendet die Auswahl direkt an die Gast-API.",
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
    'Search for the host’s SHiFT name in Borderlands 4. Guests need no extra tools. Build skills may trigger a respec. For gear only, turn off build skills before joining.':'Suche in Borderlands 4 nach dem SHiFT-Namen des Hosts. Gäste brauchen keine zusätzlichen Tools. Build-Skills können deine Skillpunkte zurücksetzen. Wenn du nur Ausrüstung möchtest, deaktiviere vor dem Beitritt die Build-Skills.',
    'Loot':'Loot','All lobbies':'Alle Lobbys','Legit':'Legit','Modded':'Modifiziert','Mixed':'Gemischt',
    'Unverified':'Ungeprüft','No loot':'Kein Loot','Refresh':'Aktualisieren',
    'Enable JavaScript to see active lobbies.':'Aktiviere JavaScript, um aktive Lobbys zu sehen.',
    'AFK community':'AFK-Community','Refresh rankings':'Rangliste aktualisieren','Ranking':'Rangliste',
    'Hosts by joins':'Hosts nach Beitritten','Hosts by saved runs':'Hosts nach gespeicherten Durchläufen',
    'Hosts by items submitted':'Hosts nach abgegebenen Items','Visitors by hosts visited':'Besucher nach besuchten Hosts',
    'Hosts appear here once their ranking is linked to a public SHiFT name. Hidden or unlinked names are omitted, so rank numbers may skip. Hosts can still see their standings in MSBT.':'Hosts erscheinen hier, sobald ihre Rangliste mit einem öffentlichen SHiFT-Namen verknüpft ist. Ausgeblendete oder nicht verknüpfte Namen fehlen, daher können Rangnummern übersprungen werden. Hosts sehen ihre Platzierung weiterhin in MSBT.',
    'With the public-run leaderboard update, confirming your SHiFT name for a new public AFK run shares your host name and that run’s totals automatically. To keep the listing public and skip ranking, turn off leaderboard sharing for this run before starting. Private runs stay unranked. A public lobby can still take guest requests when the host skips ranking. Automatic sharing uses host totals from the new run only and leaves guest names and earlier visit records out. Separate sharing and reporting choices still apply. Existing website visibility choices stay in effect.':'Mit dem Ranglisten-Update werden dein SHiFT-Name und die Gesamtzahlen einer neuen öffentlichen AFK-Runde automatisch für die Host-Rangliste freigegeben, sobald du den Namen beim Start bestätigst. Damit die Lobby öffentlich bleibt, aber ohne Ranglistenwertung, deaktiviere die Ranglistenfreigabe vor dem Start für diese Runde. Private Runden werden nicht gewertet. Eine öffentliche Lobby kann auch ohne Ranglistenwertung Gastanfragen annehmen. Die automatische Freigabe umfasst nur die Host-Gesamtzahlen dieser neuen Runde. Gastnamen und frühere Besuchsdaten bleiben außen vor. Separate Freigabe- und Berichtseinstellungen gelten weiterhin. Bisherige Sichtbarkeitseinstellungen für die Website bleiben wirksam.',
    "Before you join":"Vor dem Beitritt",
    "· Hosts who share rankings can make your full SHiFT name and visit count public through MSBT, even if you never send a request.":"· Wenn Hosts Ranglisten teilen, können dein vollständiger SHiFT-Name und die Anzahl deiner Besuche über MSBT öffentlich werden, auch wenn du nie eine Anfrage sendest.",
    "How visits work":"So funktionieren Besuche",
    "Request a correction or removal · Notice for hosts":"Berichtigung oder Löschung beantragen · Hinweis für Hosts",
    "You can ask Martin Wenn to check, correct or remove your information, even without the app or your original browser. Email":"Auch ohne die App oder deinen ursprünglichen Browser kannst du Martin Wenn bitten, deine Daten zu prüfen, zu berichtigen oder zu löschen. Schreib an",
    "Include the game, approximate visit date, display name and what you want changed. Leave out passwords, browser tokens and save files. We may need to verify the request. Other people may still have copies.":"Gib das Spiel, das ungefähre Besuchsdatum, deinen Anzeigenamen und die gewünschte Änderung an. Sende keine Passwörter, Browser-Token oder Spielstände. Eventuell müssen wir die Anfrage überprüfen. Andere Personen können noch Kopien haben.",
    "Hosting? Share this notice before inviting guests.":"Du hostest? Teile diesen Hinweis vor der Einladung.",
    "When you join my BL4 lobby, I can see your SHiFT name. If I share rankings, MSBT can make your full SHiFT name and visit count public even without a website request. https://www.funkyoushift.com/afk-lobbies/#guest-privacy":"Wenn du meiner BL4-Lobby beitrittst, sehe ich deinen SHiFT-Namen. Wenn ich Ranglisten teile, kann MSBT deinen vollständigen SHiFT-Namen und die Anzahl deiner Besuche veröffentlichen, auch ohne Anfrage auf der Website. https://www.funkyoushift.com/afk-lobbies/#guest-privacy",
    "Copy guest notice":"Hinweis für Gäste kopieren",
    "Visitor rankings can show a nickname here even when your full SHiFT name appears in MSBT’s public ranking data.":"Hier kann ein Pseudonym in der Besucherrangliste stehen, während dein vollständiger SHiFT-Name in den öffentlichen Ranglistendaten von MSBT erscheint.",
    "Request a correction or removal":"Berichtigung oder Löschung beantragen",
    "Use the browser where you chose to share. A matching join allows this site to show your name for up to 30 days. Withdrawing hides it here. Host reports and earlier visits remain. A match does not verify account ownership.":"Verwende den Browser, in dem du deinen Namen freigegeben hast. Nach einem passenden Beitritt darf diese Website deinen Namen bis zu 30 Tage lang anzeigen. Wenn du die Freigabe widerrufst, wird er hier ausgeblendet. Hostberichte und frühere Besuche bleiben erhalten. Ein passender Beitritt bestätigt nicht, wem das Konto gehört.",
    "Match capitalization exactly. This request sends a lobby-specific hash of your name and your choices. The host sees your in-game name when you join.":"Achte auf die genaue Groß- und Kleinschreibung. Die Anfrage übermittelt einen für diese Lobby berechneten Hash deines Namens und deine Auswahl. Beim Beitritt sieht der Host deinen Namen im Spiel.",
    "“Stay anonymous” skips website name sharing for this request. Earlier permissions still apply. Hosts can separately share your full SHiFT name and visit count through MSBT’s public rankings.":"„Anonym bleiben“ gibt deinen Namen für diese Anfrage auf der Website nicht frei. Frühere Freigaben gelten weiterhin. Hosts können deinen vollständigen SHiFT-Namen und die Anzahl deiner Besuche unabhängig davon über die öffentliche MSBT-Rangliste teilen.",
    "Email for correction or removal":"Berichtigung oder Löschung per E-Mail beantragen",
    "Yes sends your name and a browser token. After a matching join, this site can show your name for up to 30 days. Withdraw in this browser under Manage visitor name.":"Mit „Ja“ sendest du deinen Namen und ein Browser-Token. Nach einem passenden Beitritt kann diese Website deinen Namen bis zu 30 Tage lang anzeigen. In diesem Browser kannst du die Freigabe unter „Besuchernamen verwalten“ widerrufen.",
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
    '#api h3','#api h4','#api .kits a','#api .setup strong','#api .route-title','#api th','#api td:not(:first-child)',
    '.leader-head small','.leader-head h2','#leaderRefresh',
    'label[for="leaderMetric"]','#leaderMetric option','#leaderboard > p','.privacy summary','.privacy > p',
    '.privacy form label','#checkName','#withdrawName','footer p','footer a',
    '#picker > small','#pickInfo','#pickInfo strong','#pickFields > label',
    '.guest-privacy p','.guest-privacy strong','.guest-privacy summary','.guest-privacy a',
    '#copy-guest-notice','#guest-notice','.guest-privacy-link','#guestSharingHelp','#guestSharingHelp a','#nameSharingYes','#shareQuestion',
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
