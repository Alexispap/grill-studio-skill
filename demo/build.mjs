// Run from the repository root after npm run build. A single portable file for Pages and local previews.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {SYMBOLDATEN} from '../seite/symbole/daten.js';
const read = path => readFileSync(path,'utf8');

function example(en,scene,branch) {
  const l = (english,german) => en ? english : german;
  const items = [
    ['booking','button',l('Booking','Buchung'),l('Who confirms the booking?','Wer bestätigt die Buchung?'),
      l('Instant booking works when availability is reliable. Choose a request if volunteers need to check spare parts first.','Direkt buchen passt bei verlässlichen Terminen. Bei knappen Ersatzteilen prüft das Team die Anfrage zuerst.'),
      [l('Guests book directly','Gäste buchen direkt'),l('Book my spot','Platz buchen'),l('The slot is reserved immediately.','Der Platz ist sofort reserviert.')],
      [l('The team approves','Das Team bestätigt'),l('Send request','Anfrage senden'),l('The team checks each request first.','Das Team prüft jede Anfrage zuerst.')]],
    ['time','text',l('Duration','Dauer'),l('How long is one appointment?','Wie lange dauert ein Termin?'),
      l('A short visit is enough for a flat tire. A full hour leaves room for more involved repairs.','Für einen Platten reicht ein kurzer Besuch. Eine ganze Stunde gibt Raum für aufwendigere Reparaturen.'),
      [l('30 minutes','30 Minuten'),'10:00 – 10:30',l('Each visit lasts half an hour.','Ein Besuch dauert eine halbe Stunde.')],
      [l('One hour','Eine Stunde'),'10:00 – 11:00',l('Each visit lasts one hour.','Ein Besuch dauert eine Stunde.')]],
    ['cost','text',l('Payment','Bezahlung'),l('How should guests contribute?','Was sollen Gäste beitragen?'),
      l('A voluntary donation keeps repairs accessible. A fixed amount makes it easier to plan costs.','Eine Spende hält das Angebot offen für alle. Ein Festpreis macht die Kosten planbarer.'),
      [l('Voluntary donation','Freiwillige Spende'),l('Pay what you can','Gib, was du kannst'),l('Donations are optional.','Spenden sind freiwillig.')],
      [l('Fixed price','Festpreis'),l('€10 per visit','10 € pro Besuch'),l('Each visit costs €10.','Jeder Besuch kostet 10 €.')]]
  ];
  if(scene==='fit')items.splice(0,3,
    ['start','button',l('Guidance','Anleitung'),l('How should a workout begin?','Wie beginnt das Training?'),
     l('Audio frees your hands. A timer works in a quiet room.','Audio lässt die Hände frei. Ein Timer funktioniert auch in ruhigen Räumen.'),
     [l('Simple timer','Mit Timer'),l('Start timer','Timer starten'),l('The timer starts without sound.','Der Timer startet lautlos.')],
     [l('Coached session','Mit Audiocoach'),l('Start coaching','Coaching starten'),l('Voice cues guide each set.','Eine Stimme führt durch die Übungen.')]],
    ['pace','text',l('Pace','Tempo'),l('How intense is a set?','Wie intensiv ist ein Satz?'),
     l('A longer break gives beginners time to reset.','Eine längere Pause gibt Einsteigern Zeit, sich zu erholen.'),
     [l('Gentle','Sanft'),l('30 s on · 30 s rest','30 s aktiv · 30 s Pause'),l('Rest for half of every minute.','Jede Minute hat 30 Sekunden Pause.')],
     [l('Intense','Intensiv'),l('45 s on · 15 s rest','45 s aktiv · 15 s Pause'),l('Rest for 15 seconds per minute.','Jede Minute hat 15 Sekunden Pause.')]],
    ['look','text',l('Design','Gestaltung'),l('Which design fits the session?','Welche Gestaltung passt zur Einheit?'),
     l('Choose a quiet layout for stretching or high contrast for quick glances.','Ruhige Flächen passen zum Dehnen. Starker Kontrast hilft beim schnellen Ablesen.'),
     [l('Calm','Ruhig'),l('Breathing room','Ruhe & Fokus'),l('Soft colours and rounded controls.','Sanfte Farben und runde Tasten.')],
     [l('Sport','Sportlich'),l('Power mode','Power-Modus'),l('Bold type and strong contrast.','Kräftige Schrift und hoher Kontrast.')]]
  );
  if(scene==='team')items.splice(0,3,
    ['invite','button',l('Invitation','Einladung'),l('How can people join?','Wie kommt jemand ins Team?'),
     l('Private invitations identify the recipient. Shared links reach groups faster.','Persönliche Einladungen haben einen festen Empfänger. Links erreichen Gruppen schneller.'),
     [l('By email','Per E-Mail'),l('Invite by email','Per E-Mail einladen'),l('Only the recipient can join.','Nur der Empfänger kann beitreten.')],
     [l('Open link','Offener Link'),l('Create team link','Teamlink erstellen'),l('Anyone with the link can join.','Alle mit dem Link können beitreten.')]],
    ['role','text',l('First role','Startrolle'),l('What can new members do?','Was dürfen neue Mitglieder?'),
     l('Read-only access protects drafts. Editors can contribute right away.','Leserechte schützen Entwürfe. Mit Schreibrechten kann man sofort mitarbeiten.'),
     [l('Read only','Nur lesen'),l('Viewer','Leserechte'),l('New members can read shared notes.','Neue Mitglieder lesen gemeinsame Notizen.')],
     [l('Edit notes','Bearbeiten'),l('Editor','Schreibrechte'),l('Editors need a personal invitation.','Schreibrechte brauchen eine persönliche Einladung.')]],
    ['expiry','text',l('Expiry','Gültigkeit'),l('When does access to the invite end?','Wann verfällt die Einladung?'),
     l('Short windows limit reuse. A week works for different schedules.','Ein kurzer Zeitraum begrenzt die Nutzung. Eine Woche lässt mehr Zeit zum Antworten.'),
     [l('One day','Ein Tag'),l('Valid for 24 hours','24 Stunden gültig'),l('Unused invitations expire after one day.','Ungenutzte Einladungen verfallen nach einem Tag.')],
     [l('One week','Eine Woche'),l('Valid for 7 days','7 Tage gültig'),l('Invitations expire in a week.','Einladungen verfallen nach einer Woche.')]]
  );
  const extra={
    repair:['decline','text',l('Rejection','Absage'),l('What if the team declines?','Was passiert bei einer Absage?'),l('Another date keeps the request alive. A cancellation releases the slot.','Ein Ersatztermin hält die Anfrage offen. Eine Absage gibt den Platz frei.'),
      [l('Offer new date','Termin anbieten'),l('Alternative date available','Ersatztermin möglich'),l('Offer a different date.','Das Team bietet einen Ersatztermin an.')],
      [l('Cancel','Stornieren'),l('No rebooking','Keine Umbuchung'),l('Release the slot and notify the guest.','Platz freigeben und Gast informieren.')]],
    fit:['sound','text',l('Audio','Ton'),l('What if sound is off?','Was passiert ohne Ton?'),l('Vibration works without looking. Text also works on a tablet.','Vibration funktioniert ohne Hinsehen. Text geht auch auf dem Tablet.'),
      [l('Show captions','Untertitel'),l('Captions on','Untertitel an'),l('Display every cue.','Alle Anweisungen erscheinen als Text.')],
      [l('Vibrate','Vibrieren'),l('Haptic cues','Vibration aktiv'),l('Vibrate between sets.','Das Gerät vibriert beim Wechsel.')]],
    team:['limit','text',l('Link usage','Linknutzung'),l('How often can a link be used?','Wie oft darf man den Link nutzen?'),l('One use limits forwarding. A shared link suits a small class.','Einmalige Nutzung begrenzt die Weitergabe. Gruppenlinks eignen sich für Kurse.'),
     [l('Once','Einmal'),l('Single use','Einmal gültig'),l('The link expires after joining.','Beim Beitritt verfällt der Link.')],
     [l('Ten times','Zehnmal'),l('Up to 10 people','Bis zu 10 Personen'),l('The eleventh person needs a new invite.','Die elfte Person braucht eine neue Einladung.')]]
  };
  if(branch)items.push(extra[scene]);
  const testlauf=[];
  const fail={
    repair:[l('Slot taken','Termin belegt'),l('Offer another slot. Do not book twice.','Anderen Termin anbieten. Keine Doppelbuchung.')],
    fit:[l('Session interrupted','Training unterbrochen'),l('Pause and save the remaining time.','Pausieren und Restzeit sichern.')],
    team:[l('Invite expired','Einladung abgelaufen'),l('Deny access and offer a new invitation.','Zugang verweigern und neue Einladung anbieten.')]
  }[scene];
  const baum=[],steckbrief=[],fields={};
  const entscheidungen=items.map(([id,typ,kurz,frage,mehr,...choices])=>{
    const voraussetzungen=id===extra[scene][0]?[items[0][0]]:[];
    baum.push({id,kurz,aktiv:true,voraussetzungen});
    const optionen=choices.map(([name,text,note],index)=>{
      const part={id,typ,text,entscheidung:id,...(typ==='button'?{betont:true}:{})};
      const probe={aktion:typ==='button'?text:name,ergebnis:note,sonderfaelle:typ==='button'?[{fall:fail[0],ergebnis:fail[1]},{fall:l('Offline','Keine Verbindung'),ergebnis:l('Preserve the draft and retry.','Entwurf behalten und erneut versuchen.')}]:[]};
      const line={abschnitt:kurz,text:note,entscheidung:id};
      if (!index) { testlauf.push({entscheidung:id,...probe});fields[id]=part;steckbrief.push(line);return {key:'a',name}; }
      const konflikte=id==='role'?[{entscheidung:'invite',option:'b',grund:l('Editors need a private invitation. Choose email or read-only access.','Schreibrechte brauchen eine persönliche Einladung. Wähle E-Mail oder Nur lesen.')}]:[];
      return {key:'b',name,probe,konflikte,aenderung:{geaendert:[part],steckbrief:[line]}};
    });
    return {id,kurz,frage,mehr,voraussetzungen,blatt:'screens',empfehlung:'a',optionen};
  });
  const [vorhaben,title,header,subtitle,idee]={
    repair:[l('Repair Café','Reparaturcafé'),l('Reserve a spot','Termin vereinbaren'),l('Bicycle repair','Fahrradreparatur'),l('Saturday, 12 June','Samstag, 12. Juni'),l('A booking app for a volunteer workshop.','Eine Termin-App für eine offene Werkstatt.')],
    fit:[l('Workout','Training'),l('Interval training','Intervalltraining'),l('Morning session','Morgentraining'),l('12 sets · 12 minutes','12 Sätze · 12 Minuten'),l('A workout you can follow hands-free.','Ein Training, das ohne freie Hände funktioniert.')],
    team:[l('Team access','Teamzugang'),l('Grow the team','Team erweitern'),l('Studio members','Studiomitglieder'),l('8 members · 2 pending','8 Mitglieder · 2 ausstehend'),l('Invite people to a shared workspace.','Menschen zur Zusammenarbeit einladen.')]
  }[scene];
  const bausteine=[{typ:'schritt',id:'visit',titel:title,text:idee,kinder:[
    {typ:'fenster',id:'app',art:'handy',titel:vorhaben,kinder:[{typ:'stapel',id:'content',kinder:[
      {typ:'ueberschrift',id:'bike',text:header},
      {typ:'meta',id:'day',text:subtitle},
      ...items.slice(1).map(row=>fields[row[0]]),fields[items[0][0]]
    ]}]}]}];
  const entwurf={testlauf,bausteine,blaetter:['screens'],steckbrief};
  if(scene==='fit'){
    entwurf.gestaltung={fenster:'app',stimmung:{wert:'Ruhig',entscheidung:'look'},farbe:{wert:{name:'Moos',wert:'#165948'}},schrift:{wert:'editorial'},kanten:{wert:'rund'},modus:{wert:'hell'},dichte:{wert:'ausgewogen'},flaechen:{wert:'farbe'}};
    entscheidungen[2].optionen[1].aenderung.gestaltung={stimmung:'Sport',farbe:{name:'Limette',wert:'#d6ff63'},schrift:'sachlich',kanten:'eckig',modus:'dunkel'};
    entwurf.blaetter.push('gestaltung');
  }
  return {vorhaben,idee,runde:{runde:1,entscheidungen,baum,entwurf},
    runden:[],rundenId:scene,zurueckgestellt:[],gliederung:baum.map(b=>({...b,tiefe:0,zustand:'anDerFrontier'})),
    skizze:{entwurf,inTusche:[],eigeneAntworten:[]},offeneFragen:[],begriffe:[],adrs:[]};
}

const data=JSON.stringify(Object.fromEntries(['repair','fit','team'].map(scene=>[scene,Object.fromEntries(['en','de'].map(lang=>[lang,[false,true].map(branch=>example(lang==='en',scene,branch))]))]))).replaceAll('<','\\u003c');
const css=read('seite/schriften/schriften.css').replace(/url\(([^)]+)\)/g,(_,name)=>'url(data:font/woff2;base64,'+readFileSync('seite/schriften/'+name).toString('base64')+')');
const licenses=['inter','fraunces','nunito','jetbrains-mono','caveat'].map(name=>read('seite/schriften/OFL-'+name+'.txt')).join('\n')+read('seite/symbole/LIZENZ-lucide.txt')+read('LICENSE');
const html=read('seite/index.html').replace('<body>','<body class="demo">')
  .replace('      Grill Studio\n', '      <span>Grill Studio<a class="legal" href="https://alexispap.github.io/grill-studio-skill/install/terms/">Info &amp; privacy</a></span>\n')
  .replace('<title>grill-studio</title>','<title>Grill Studio · Interactive demo</title>')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+(file.includes('schriften')?css:read('seite/'+file))+'</style>')
  .replace('<script type="module" src="studio.js"></script>',()=>`<style>${read('demo/demo.css')}</style>
  <script type="application/json" id="sample">${data}</script>
  <script type="application/json" id="symbole">${JSON.stringify({mehr:SYMBOLDATEN.mehr})}</script>
  <script type="module">${read('dist/ansicht.js').replace(/<\/script/gi,'<\\/script')}</script>`)
  .replace('</body>',()=>'<pre hidden>'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></body>');
mkdirSync('pages',{recursive:true});
writeFileSync('pages/index.html',html);
