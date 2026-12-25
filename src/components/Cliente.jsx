import { useState, useMemo, useEffect, useRef } from "react";

// ID dell'account Dimitri (permesso leader in Team.jsx, stesso ID usato qui come radice
// per decidere chi e' nella sua squadra sinistra). NON e' lo stesso ID di LUDOVICO_ID
// (root strutturale dell'intero albero) - i due sono tenuti separati di proposito, vedi CLAUDE.md.
const DIMITRI_ID = "720d0d85-b356-46e7-8b27-0e33eeea9ae5";

// Copiate da App.jsx, come gia' fa Profilo.jsx: servono SOLO alla vista "Il mio team"
// per rileggere dal DB i percorsi aggiornati degli altri (allProfiles e' una foto presa
// al login, quindi senza rilettura si vedrebbero i progressi vecchi).
const SB_URL = "https://kuxrpbsvnkxhsicbyupp.supabase.co";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1eHJwYnN2bmt4aHNpY2J5dXBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIwNzMwODIsImV4cCI6MjA5NzY0OTA4Mn0.s_lqOUC8939I2Wgf-Qkcq9WaiH1Nxze1uv4-PIV6s7I";

// Copiata identica da Eventi.jsx (getSquadraRelativeTo) per non reimplementare la logica
// di risalita della catena positioned_under - un'implementazione leggermente diversa qui
// rischierebbe lo stesso bug di sottostima gia' documentato in CLAUDE.md (punto 7).
function getSquadraRelativeTo(rootId, memberId, allProfiles, positions, cache) {
  if (memberId === rootId) return null;
  if (cache[memberId] !== undefined) return cache[memberId];
  const pos = (positions || []).find(p => p.member_id === memberId && p.upline_id === rootId);
  if (pos) { cache[memberId] = pos.team; return pos.team; }
  const member = (allProfiles || []).find(p => p.id === memberId);
  const parent = member ? (allProfiles || []).find(p => p.id === member.positioned_under) : null;
  const result = parent && parent.id !== memberId ? getSquadraRelativeTo(rootId, parent.id, allProfiles, positions, cache) : null;
  cache[memberId] = result;
  return result;
}

// ══════════════════════════════════════════════════════════════
// PERCORSO (onboarding della squadra sinistra di Dimitri, da dicembre 2026)
// ══════════════════════════════════════════════════════════════
// Sostituisce il vecchio onboarding a 3 fasi sbloccabili in ordine. Ora gli step si
// spuntano liberamente e la "fase" di una persona e' la PRIMA fase con step ancora da fare.
//
// Unica configurazione: ogni step ha un CODICE FISSO, ed e' il codice che si salva.
// Si possono rinominare, spostare tra fasi o aggiungere step senza perdere le spunte
// gia' fatte. Non cambiare mai il codice di uno step esistente: le spunte salvate
// con il codice vecchio sparirebbero in silenzio.
//
// Dati in profiles.percorso (jsonb), separato da onboarding_progress che usa
// OnboardingAlt con una struttura sua:
//   { steps: { map:true, ... }, giorni: { "2026-12-17": { inv:2 } }, agg: "<ISO>" }
// I follow-up NON stanno qui: si contano dai FUP1 dei prospect (vedi caricaFup1).
const FASI_PERCORSO = [
  {
    n: 1, titolo: "Fase 1", sotto: "Partenza",
    steps: [
      { code: "map", nome: "The Map", meta: "Click \u00b7 1h30", url: "https://themap.click/map" },
      { code: "pg", nome: "Now", meta: "2h", url: "https://app.worthnow.com/" },
      { code: "biz", nome: "Il business del XXI secolo", meta: "Libro / pdf", url: "https://drive.google.com/file/d/1FzlONRV21lQ7jK0GQm8OM5sgkjGZ-bCb/view" },
    ],
  },
  {
    n: 2, titolo: "Fase 2", sotto: "Basi",
    steps: [
      { code: "az1", nome: "Le Azioni", meta: "Wow \u00b7 attivazione e base", url: "https://wowpowers.com/it/path/fa10a5df-8c58-4407-a067-62a6a72be353" },
      // Nessun link di proposito: e' un'azione (avviare il PAC), non un contenuto da guardare
      { code: "pac", nome: "PAC in S&P 500", meta: "Avvia il piano di accumulo", url: null },
      { code: "cs", nome: "Consultant School", meta: "Click", url: "https://www.myclick.space/c/consultant-school-7a1812" },
      { code: "le", nome: "Live Enrico", meta: "lun\u2013ven \u00b7 08:30 e 18:30", url: "https://wowpowers.com/it/stream-player/enrico/livestream/66107c76-302e-4d66-8c6a-4ce778b994bf?reference=TOP_EDUCATORS" },
    ],
  },
  {
    n: 3, titolo: "Fase 3", sotto: "Crescita",
    steps: [
      // Stesso link di az1 di proposito: da li' si sceglie intermedio/avanzato.
      // Codice separato (az2) perche' la spunta e' indipendente da quella della Fase 2.
      { code: "az2", nome: "Le Azioni", meta: "Wow \u00b7 intermedio e avanzato", url: "https://wowpowers.com/it/path/fa10a5df-8c58-4407-a067-62a6a72be353" },
      { code: "gopro", nome: "Go Pro", meta: "Libro / pdf", url: "https://drive.google.com/drive/u/0/folders/1hdSLp5o_69riokIELv_fX_OcSAtj-1JM" },
      { code: "lm", nome: "Live Manuela", meta: "mercoled\u00ec \u00b7 20:30", url: "https://wowpowers.com/it/stream-player/manuela/livestream/40646138-c168-4fb0-8cdd-67854eaef540" },
    ],
  },
];
const PERCORSO_CODICI = FASI_PERCORSO.flatMap(f => f.steps.map(s => s.code));
const OBIETTIVO_FUP = 3;       // follow-up minimi al giorno
const GIORNI_STORICO = 120;    // quanti giorni di contatori si tengono nel jsonb
const ORE_FERMA = 72;          // dopo quante ore senza aggiornamenti una persona e' "ferma"
const RITARDO_SALVATAGGIO = 600; // ms: cinque tap su "+" diventano UNA scrittura

const VERDE = "#10b981";   // colore funzionale "fatto", lo stesso del resto dell'onboarding
const AMBRA = "#f59e0b";   // colore funzionale "attenzione" (gia' usato per INTERESSE Medio)

// Il "giorno" e' quello italiano, non UTC: tra mezzanotte e l'una (le due d'estate)
// toISOString darebbe ancora la data di ieri e i contatori non ripartirebbero.
const FMT_GIORNO = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" });
function giornoRoma(d) { return FMT_GIORNO.format(d || new Date()); }
function giornoRomaFa(n) { return giornoRoma(new Date(Date.now() - n * 864e5)); }

function normalizzaPercorso(p) {
  const x = p && typeof p === "object" ? p : {};
  return {
    steps: x.steps && typeof x.steps === "object" ? x.steps : {},
    giorni: x.giorni && typeof x.giorni === "object" ? x.giorni : {},
    agg: x.agg || null,
  };
}

// Tiene solo gli ultimi GIORNI_STORICO giorni di contatori: il jsonb non cresce all'infinito.
// Le chiavi sono "AAAA-MM-GG", quindi il confronto tra stringhe e' anche cronologico.
function potaPercorso(p) {
  const limite = giornoRomaFa(GIORNI_STORICO);
  const giorni = {};
  Object.keys(p.giorni || {}).forEach(k => { if (k >= limite) giorni[k] = p.giorni[k]; });
  return { steps: p.steps || {}, giorni, agg: p.agg || null };
}

// Tutto quello che la vista team mostra di una persona, calcolato in un punto solo.
// fupMappa: i FUP1 della persona per giorno (da caricaFup1). Il follow-up NON si legge
// piu' da percorso.giorni: eventuali valori "fup" rimasti li' vengono ignorati.
function riassuntoPercorso(raw, fupMappa) {
  const p = normalizzaPercorso(raw);
  const fatti = PERCORSO_CODICI.filter(c => p.steps[c]).length;
  const primaAperta = FASI_PERCORSO.find(f => f.steps.some(s => !p.steps[s.code]));
  const oggi = p.giorni[giornoRoma()] || {};
  // "Ultima attivita'": la piu' recente tra una modifica al percorso e un FUP1 spuntato.
  // Senza il FUP1, chi lavora tutti i giorni sui prospect ma non riapre il percorso
  // risulterebbe "ferma".
  const aggPercorso = p.agg ? new Date(p.agg).getTime() : null;
  const aggFup = ultimoFupMs(fupMappa);
  const aggMs = Math.max(aggPercorso || 0, aggFup || 0) || null;
  return {
    steps: p.steps,
    fatti,
    pct: Math.round(fatti / PERCORSO_CODICI.length * 100),
    fase: primaAperta ? primaAperta.n : 0, // 0 = completato
    inv: oggi.inv || 0,
    fup: fupOggi(fupMappa),
    settimana: fupSettimana(fupMappa),
    aggMs,
    ferma: !aggMs || (Date.now() - aggMs) >= ORE_FERMA * 36e5,
  };
}

function quandoAggiornato(ms) {
  if (!ms) return "Nessuna attivit\u00e0";
  const ore = (Date.now() - ms) / 36e5;
  if (ore < 1) return "Attivo da poco";
  if (ore < 24) { const h = Math.floor(ore); return "Attivo " + h + (h === 1 ? " ora fa" : " ore fa"); }
  if (ore < 48) return "Attivo ieri";
  return "Attivo " + Math.floor(ore / 24) + " giorni fa";
}

// Rilegge solo id + percorso dei membri, a blocchi (un URL con centinaia di id
// supererebbe la lunghezza massima). Stesso schema di intestazioni di App.jsx.
async function caricaPercorsi(token, ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 80) {
    const blocco = ids.slice(i, i + 80);
    const res = await fetch(SB_URL + "/rest/v1/profiles?select=id,percorso&id=in.(" + blocco.join(",") + ")", {
      headers: { apikey: SB_KEY, Authorization: "Bearer " + token },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const righe = await res.json();
    (righe || []).forEach(r => { out[r.id] = r.percorso; });
  }
  return out;
}

// FOLLOW-UP = FUP1 spuntati nei prospect, NON un contatore a mano (dal 18/12/2026).
// Per ogni proprietario conta, giorno per giorno, i prospect con FUP1 nello storico a
// quella data. `cs` (contiene) fa filtrare a Supabase solo i prospect che hanno un FUP1,
// invece di scaricarli tutti. Esclusi i prospect in RIMBORSO, come in ogni altro conteggio.
// Attenzione: la data nello storico la scrive today() di shared.jsx, che e' in UTC. Un FUP1
// spuntato tra mezzanotte e l'una (le due d'estate) finisce sul giorno prima: e' lo stesso
// comportamento del resto del CRM, qui non si corregge per non avere due date diverse.
const FILTRO_FUP1 = encodeURIComponent(JSON.stringify([{ fase: "FUP1" }]));
async function caricaFup1(token, userIds) {
  const out = {}; // { userId: { "AAAA-MM-GG": n } }
  for (let i = 0; i < userIds.length; i += 80) {
    const blocco = userIds.slice(i, i + 80);
    // A pagine: oltre 1000 righe Supabase taglia il resto senza errore (vedi sbFetchTutto in App.jsx)
    const righe = [];
    for (let giri = 0; giri < 500; giri++) {
      const res = await fetch(SB_URL + "/rest/v1/prospects?select=user_id,fase,storico&user_id=in.(" + blocco.join(",") + ")&storico=cs." + FILTRO_FUP1 + "&order=id&limit=1000&offset=" + righe.length, {
        headers: { apikey: SB_KEY, Authorization: "Bearer " + token },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const pagina = await res.json();
      if (!pagina || pagina.length === 0) break;
      righe.push(...pagina);
    }
    righe.forEach(p => {
      if (p.fase === "RIMBORSO") return;
      const voce = (p.storico || []).find(s => s.fase === "FUP1");
      if (!voce || !voce.data) return;
      const perUtente = out[p.user_id] = out[p.user_id] || {};
      perUtente[voce.data] = (perUtente[voce.data] || 0) + 1;
    });
  }
  return out;
}

// Follow-up di un giorno e dei 7 giorni, da una mappa { "AAAA-MM-GG": n }.
function fupOggi(mappa) { return (mappa || {})[giornoRoma()] || 0; }
function fupSettimana(mappa) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (((mappa || {})[giornoRomaFa(i)] || 0) >= OBIETTIVO_FUP) n++;
  return n;
}
// Ultimo giorno con almeno un FUP1, come istante (mezzogiorno di quel giorno).
function ultimoFupMs(mappa) {
  const giorni = Object.keys(mappa || {}).sort();
  return giorni.length ? new Date(giorni[giorni.length - 1] + "T12:00:00").getTime() : null;
}

const stileCard = { background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 14, padding: 16 };

function BarraPercorso({ pct, altezza = 6 }) {
  return (
    <div style={{ height: altezza, borderRadius: 99, background: "var(--bg4)", overflow: "hidden" }}>
      <div style={{ width: Math.max(0, Math.min(100, pct)) + "%", height: "100%", borderRadius: 99, background: "linear-gradient(90deg,var(--a1),var(--a2))", transition: "width .3s" }} />
    </div>
  );
}

function SelettoreTab({ tabs, attivo, onChange }) {
  return (
    <div style={{ display: "inline-flex", gap: 4, background: "var(--bg3)", borderRadius: 9, padding: 3, border: "1px solid var(--border)" }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          style={{
            padding: "9px 16px", minHeight: 40, borderRadius: 7, border: "none", cursor: "pointer",
            fontSize: 11, fontWeight: 800, fontFamily: "inherit", transition: "all .2s",
            background: attivo === t.id ? "var(--bg4)" : "transparent",
            color: attivo === t.id ? "var(--a2)" : "var(--muted)",
            boxShadow: attivo === t.id ? "inset 0 0 0 1px var(--sidebar-border)" : "none",
          }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

// Contenitore: "Il mio percorso" + (se ci sono persone sotto di te su questo percorso) "Il mio team".
// previewMode (solo Dimitri): le spunte funzionano a schermo ma non si salva MAI nulla.
function OnboardingPercorso({ auth, onUpdateProfile, previewMode, allProfiles, positions }) {
  const [tab, setTab] = useState("mio");

  // Le persone sotto di te nell'albero (positioned_under, tutta la profondita') che stanno
  // nella squadra sinistra di Dimitri, cioe' quelle che vedono QUESTO onboarding.
  // Per chi e' gia' nella sinistra il filtro non toglie nessuno (chi sta sotto di te sta
  // nella tua stessa gamba); serve a Dimitri, che altrimenti vedrebbe anche la destra.
  // allProfiles NON viene filtrato a monte: la risalita dell'albero deve restare intatta.
  const membri = useMemo(() => {
    const tutti = allProfiles || [];
    const me = auth?.userId;
    if (!me) return [];
    const figli = {};
    tutti.forEach(p => { if (p.positioned_under) (figli[p.positioned_under] = figli[p.positioned_under] || []).push(p); });
    const res = [];
    const visti = new Set([me]);
    const coda = [me];
    while (coda.length) {
      const id = coda.shift();
      (figli[id] || []).forEach(c => { if (!visti.has(c.id)) { visti.add(c.id); res.push(c); coda.push(c.id); } });
    }
    const cache = {};
    return res.filter(m => getSquadraRelativeTo(DIMITRI_ID, m.id, tutti, positions || [], cache) === "sinistra");
  }, [allProfiles, positions, auth?.userId]);

  const haTeam = membri.length > 0;

  return (
    <div style={{ padding: "2rem 2.2rem", maxWidth: 1240, margin: "0 auto" }}>
      {haTeam && (
        <div style={{ marginBottom: 22 }}>
          <SelettoreTab attivo={tab} onChange={setTab}
            tabs={[{ id: "mio", label: "Il mio percorso" }, { id: "team", label: "Il mio team" }]} />
        </div>
      )}
      {haTeam && tab === "team"
        ? <PercorsoTeam auth={auth} membri={membri} />
        : <PercorsoPersona auth={auth} onUpdateProfile={onUpdateProfile} previewMode={previewMode} />}
    </div>
  );
}

function PercorsoPersona({ auth, onUpdateProfile, previewMode }) {
  const [dati, setDati] = useState(() => normalizzaPercorso(auth?.profile?.percorso));
  const [statoSalvataggio, setStatoSalvataggio] = useState("idle"); // idle | saving | saved | error
  // FUP1 dei propri prospect, per giorno. null = in caricamento, "errore" = non letti.
  const [fupMappa, setFupMappa] = useState(null);

  // Si rilegge a ogni apertura della sezione: chi spunta un FUP1 nella griglia prospect e
  // torna qui (il componente si rimonta cambiando sezione) vede gia' il numero aggiornato.
  useEffect(() => {
    if (!auth?.token || !auth?.userId) return;
    let annullato = false;
    caricaFup1(auth.token, [auth.userId])
      .then(m => { if (!annullato) setFupMappa(m[auth.userId] || {}); })
      .catch(() => { if (!annullato) setFupMappa("errore"); });
    return () => { annullato = true; };
  }, [auth?.token, auth?.userId]);

  // Ref, non state: il timer e il salvataggio leggono SEMPRE l'ultima versione dei dati
  // e l'ultima onUpdateProfile (che porta con se' il token, rinnovato ogni ora da App.jsx).
  // Leggendoli dalla closure del render in cui e' partito il timer si salverebbe un dato
  // vecchio, o si userebbe un token scaduto.
  const datiRef = useRef(dati);
  const onUpdateRef = useRef(onUpdateProfile);
  onUpdateRef.current = onUpdateProfile;
  const timerRef = useRef(null);
  const inCorsoRef = useRef(false);
  const daRifareRef = useRef(false);

  async function salva() {
    timerRef.current = null;
    // Mai due PATCH in volo insieme: se ne arrivasse una vecchia dopo una nuova,
    // sul DB resterebbe la versione vecchia. Se ne serve un'altra, parte alla fine.
    if (inCorsoRef.current) { daRifareRef.current = true; return; }
    inCorsoRef.current = true;
    const esito = await onUpdateRef.current({ percorso: potaPercorso(datiRef.current) }, true);
    inCorsoRef.current = false;
    if (daRifareRef.current) { daRifareRef.current = false; salva(); return; }
    // updateProfile ritorna false se la scrittura fallisce (e mostra gia' il toast d'errore).
    setStatoSalvataggio(esito === false ? "error" : "saved");
  }

  function aggiorna(trasforma) {
    const next = { ...trasforma(datiRef.current), agg: new Date().toISOString() };
    datiRef.current = next;
    setDati(next);
    if (previewMode) return;
    setStatoSalvataggio("saving");
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(salva, RITARDO_SALVATAGGIO);
  }

  // Se si cambia sezione mentre un salvataggio e' ancora in attesa, parte subito invece di perdersi.
  useEffect(() => () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      onUpdateRef.current({ percorso: potaPercorso(datiRef.current) }, true);
    }
  }, []);

  function toggleStep(code) {
    aggiorna(p => {
      const steps = { ...p.steps };
      if (steps[code]) delete steps[code]; else steps[code] = true;
      return { ...p, steps };
    });
  }

  // La chiave del giorno si calcola AL CLICK: con la pagina aperta a cavallo della
  // mezzanotte, il primo tap del nuovo giorno finisce sul giorno giusto.
  function cambiaContatore(chiave, delta) {
    const g = giornoRoma();
    aggiorna(p => {
      const oggi = { inv: 0, ...(p.giorni[g] || {}) };
      oggi[chiave] = Math.max(0, (oggi[chiave] || 0) + delta);
      return { ...p, giorni: { ...p.giorni, [g]: oggi } };
    });
  }

  const fattiTot = PERCORSO_CODICI.filter(c => dati.steps[c]).length;
  const pctTot = Math.round(fattiTot / PERCORSO_CODICI.length * 100);
  const oggi = dati.giorni[giornoRoma()] || {};
  const inv = oggi.inv || 0;
  const fupPronti = fupMappa && fupMappa !== "errore";
  const fup = fupPronti ? fupOggi(fupMappa) : 0;

  const etichettaSalvataggio = previewMode ? "Anteprima: non si salva nulla"
    : statoSalvataggio === "saving" ? "Salvataggio\u2026"
    : statoSalvataggio === "saved" ? "Salvato"
    : statoSalvataggio === "error" ? "Non salvato, controlla la connessione"
    : "";
  const coloreSalvataggio = statoSalvataggio === "saved" ? VERDE : statoSalvataggio === "error" ? "#ef4444" : "var(--muted)";

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 18, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontWeight: 900, fontSize: 24, color: "var(--text)", margin: "0 0 6px" }}>Il tuo percorso</h1>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>I primi step, fase per fase. Spunta ogni cosa che completi.</p>
        </div>
        <div style={{ flex: "0 1 280px", minWidth: 220 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6, gap: 10 }}>
            <span style={{ fontSize: 26, fontWeight: 900, color: "var(--text)" }}>{pctTot}%</span>
            <span style={{ fontSize: 11, color: coloreSalvataggio, textAlign: "right" }}>{etichettaSalvataggio}</span>
          </div>
          <BarraPercorso pct={pctTot} />
        </div>
      </div>

      {/* auto-fit: 4 colonne su schermo largo, 2 su tablet, 1 su telefono, senza media query */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 12, alignItems: "start" }}>
        {FASI_PERCORSO.map(f => {
          const fatti = f.steps.filter(s => dati.steps[s.code]).length;
          const completa = fatti === f.steps.length;
          return (
            <div key={f.n} style={stileCard}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>
                {f.titolo} <span style={{ color: "var(--muted)", fontWeight: 600 }}>{"\u00b7 " + f.sotto}</span>
              </div>
              <div style={{ fontSize: 11, color: completa ? VERDE : "var(--muted)", margin: "8px 0 6px", fontWeight: completa ? 700 : 500 }}>
                {fatti} di {f.steps.length} completati
              </div>
              <BarraPercorso pct={fatti / f.steps.length * 100} />
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
                {f.steps.map(s => (
                  <StepPercorso key={s.code} step={s} fatto={!!dati.steps[s.code]} onToggle={() => toggleStep(s.code)} />
                ))}
              </div>
            </div>
          );
        })}

        <div style={{ ...stileCard, background: "var(--bg)", borderColor: "var(--border2)" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>Per tutto il percorso</div>
          <div style={{ fontSize: 11, color: "var(--muted)", margin: "8px 0 4px" }}>Ogni giorno, dalla prima fase in poi</div>
          <ContatorePercorso label="Inviti" valore={inv}
            onMeno={() => cambiaContatore("inv", -1)} onPiu={() => cambiaContatore("inv", 1)} />
          <ContatorePercorso label="Follow-up" valore={fupPronti ? fup : "\u2013"}
            sottotitolo="FUP1 segnati oggi nei tuoi prospect"
            nota={fupMappa === "errore" ? "Non riesco a leggere i tuoi prospect, riprova pi\u00f9 tardi"
              : !fupPronti ? "Carico\u2026"
              : fup >= OBIETTIVO_FUP ? "Obiettivo di oggi raggiunto"
              : "Oggi: " + fup + " di " + OBIETTIVO_FUP + " (minimo " + OBIETTIVO_FUP + " al giorno)"}
            notaOk={fupPronti && fup >= OBIETTIVO_FUP} />
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 12 }}>I numeri ripartono da zero ogni giorno.</div>
        </div>
      </div>
    </div>
  );
}

function StepPercorso({ step, fatto, onToggle }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 10, padding: "4px 8px 4px 2px" }}>
      {/* Bersaglio 44px per il dito; il quadratino visibile resta 20px */}
      <button role="checkbox" aria-checked={fatto} aria-label={step.nome} onClick={onToggle}
        style={{ width: 44, height: 44, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
        <span style={{
          width: 20, height: 20, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 12, fontWeight: 800, color: "#fff",
          background: fatto ? VERDE : "var(--bg2)",
          border: "1.5px solid " + (fatto ? VERDE : "var(--border2)"),
        }}>
          {fatto ? "\u2713" : ""}
        </span>
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, color: fatto ? "var(--muted)" : "var(--text)", textDecoration: fatto ? "line-through" : "none" }}>{step.nome}</div>
        <div style={{ fontSize: 11, color: "var(--muted)" }}>{step.meta}</div>
      </div>
      {step.url && (
        <a href={step.url} target="_blank" rel="noopener noreferrer" aria-label={"Apri " + step.nome}
          style={{ flexShrink: 0, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 9, background: "var(--bg2)", border: "1px solid var(--border2)", color: "var(--a2)", textDecoration: "none", fontSize: 15 }}>
          {"\u2197"}
        </a>
      )}
    </div>
  );
}

// Con onMeno/onPiu e' un contatore a mano (Inviti); senza, mostra solo il numero
// calcolato altrove (Follow-up, dai FUP1 dei prospect).
function ContatorePercorso({ label, sottotitolo, valore, onMeno, onPiu, nota, notaOk }) {
  const stileBtn = { width: 44, height: 44, borderRadius: 10, border: "1px solid var(--border2)", background: "var(--bg2)", color: "var(--text)", fontSize: 20, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
  const aMano = !!(onMeno && onPiu);
  return (
    <div style={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 10, padding: 12, marginTop: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 44 }}>
        <span>
          <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{label}</span>
          {sottotitolo && <span style={{ display: "block", fontSize: 11, color: "var(--muted)" }}>{sottotitolo}</span>}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {aMano && <button onClick={onMeno} aria-label={"Togli uno da " + label} style={stileBtn}>{"\u2212"}</button>}
          <span style={{ minWidth: 30, textAlign: "center", fontSize: 20, fontWeight: 900, color: "var(--text)" }}>{valore}</span>
          {aMano && <button onClick={onPiu} aria-label={"Aggiungi uno a " + label} style={stileBtn}>+</button>}
        </span>
      </div>
      {nota && <div style={{ fontSize: 11, marginTop: 6, color: notaOk ? VERDE : "var(--muted)", fontWeight: notaOk ? 700 : 500 }}>{nota}</div>}
    </div>
  );
}

const FILTRI_TEAM = [
  { id: "tutti", label: "Tutti", fn: () => true },
  { id: "f1", label: "Fase 1", fn: r => r.fase === 1 },
  { id: "f2", label: "Fase 2", fn: r => r.fase === 2 },
  { id: "f3", label: "Fase 3", fn: r => r.fase === 3 },
  { id: "comp", label: "Completati", fn: r => r.fase === 0 },
  { id: "ferme", label: "Ferme", fn: r => r.contaFerma },
];

function PercorsoTeam({ auth, membri }) {
  const [freschi, setFreschi] = useState(null);     // { id: percorso } riletti dal DB
  const [fupPerUtente, setFupPerUtente] = useState({}); // { id: { giorno: n } } dai prospect
  const [caricamento, setCaricamento] = useState("idle"); // idle | loading | error
  const [filtro, setFiltro] = useState("tutti");
  const [cerca, setCerca] = useState("");
  const [ordina, setOrdina] = useState("agg");
  const [aperti, setAperti] = useState({});

  const ids = useMemo(() => membri.map(m => m.id), [membri]);

  async function ricarica() {
    if (!auth?.token || ids.length === 0) return;
    setCaricamento("loading");
    try {
      // In parallelo: percorsi (steps, inviti) e FUP1 dai prospect
      const [percorsi, fup] = await Promise.all([caricaPercorsi(auth.token, ids), caricaFup1(auth.token, ids)]);
      setFreschi(percorsi);
      setFupPerUtente(fup);
      setCaricamento("idle");
    } catch (e) {
      setCaricamento("error"); // si resta sui dati di allProfiles (foto del login)
    }
  }

  // Rilettura all'apertura della vista. ids.join come dipendenza: cambia solo se cambia la squadra.
  useEffect(() => { ricarica(); }, [ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const righe = useMemo(() => membri.map(m => {
    const r = riassuntoPercorso(freschi && m.id in freschi ? freschi[m.id] : m.percorso, fupPerUtente[m.id]);
    const attivo = !m.stato_membro || m.stato_membro === "attivo";
    return {
      ...r,
      id: m.id,
      nome: ((m.nome || "") + " " + (m.cognome || "")).trim() || m.email || "Senza nome",
      diretto: m.upline_id === auth?.userId,
      attivo,
      statoMembro: m.stato_membro,
      // Rimborsati/mollati restano in lista ma fuori dai conteggi (stessa regola del resto del CRM)
      contaFerma: attivo && r.ferma,
    };
  }), [membri, freschi, fupPerUtente, auth?.userId]);

  const attivi = righe.filter(r => r.attivo);
  const okOggi = attivi.filter(r => r.fup >= OBIETTIVO_FUP).length;
  const ferme = attivi.filter(r => r.ferma).length;

  const filtroFn = (FILTRI_TEAM.find(f => f.id === filtro) || FILTRI_TEAM[0]).fn;
  const q = cerca.trim().toLowerCase();
  const visibili = righe
    .filter(r => filtroFn(r) && (!q || r.nome.toLowerCase().includes(q)))
    .sort((a, b) =>
      ordina === "nome" ? a.nome.localeCompare(b.nome)
      : ordina === "avanti" ? b.pct - a.pct
      : ordina === "indietro" ? a.pct - b.pct
      : (b.aggMs || 0) - (a.aggMs || 0));

  const stileInput = { minHeight: 44, borderRadius: 10, border: "1px solid var(--border2)", background: "var(--bg3)", color: "var(--text)", padding: "0 12px", fontSize: 16, fontFamily: "inherit" };

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontWeight: 900, fontSize: 24, color: "var(--text)", margin: "0 0 6px" }}>Il mio team</h1>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Le persone sotto di te che seguono questo percorso.</p>
        </div>
        <button onClick={ricarica} disabled={caricamento === "loading"}
          style={{ minHeight: 40, padding: "0 14px", borderRadius: 10, border: "1px solid var(--border2)", background: "var(--bg3)", color: caricamento === "error" ? "#ef4444" : "var(--muted)", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          {caricamento === "loading" ? "Aggiorno\u2026" : caricamento === "error" ? "Dati non aggiornati, riprova" : "Aggiorna"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12, marginBottom: 18 }}>
        <div style={{ ...stileCard, background: "var(--a1-13)", borderColor: "var(--a1-25)" }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>Obiettivo follow-up oggi</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "var(--text)", marginTop: 2 }}>
            {okOggi} <span style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700 }}>di {attivi.length}</span>
          </div>
        </div>
        <div style={stileCard}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>Ferme da 3+ giorni</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "var(--text)", marginTop: 2 }}>{ferme}</div>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {FILTRI_TEAM.map(f => {
          const on = filtro === f.id;
          return (
            <button key={f.id} onClick={() => setFiltro(f.id)} aria-pressed={on}
              style={{
                minHeight: 40, padding: "0 14px", borderRadius: 99, cursor: "pointer", fontFamily: "inherit",
                fontSize: 12, fontWeight: 700,
                border: "1px solid " + (on ? "var(--a1-25)" : "var(--border2)"),
                background: on ? "var(--a1-13)" : "var(--bg3)",
                color: on ? "var(--a2)" : "var(--muted)",
              }}>
              {f.label}<span style={{ opacity: .75, marginLeft: 5 }}>{righe.filter(f.fn).length}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <input type="search" value={cerca} onChange={e => setCerca(e.target.value)} placeholder="Cerca per nome" aria-label="Cerca per nome"
          style={{ ...stileInput, flex: "1 1 220px" }} />
        <select value={ordina} onChange={e => setOrdina(e.target.value)} aria-label="Ordina" style={stileInput}>
          <option value="agg">Ultimo aggiornamento</option>
          <option value="avanti">Più avanti</option>
          <option value="indietro">Più indietro</option>
          <option value="nome">Nome</option>
        </select>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {visibili.length === 0
          ? <div style={{ color: "var(--muted)", fontSize: 13, padding: "20px 4px" }}>Nessuno con questi filtri.</div>
          : visibili.map(r => (
            <RigaTeamPercorso key={r.id} r={r} aperta={!!aperti[r.id]}
              onToggle={() => setAperti(prev => ({ ...prev, [r.id]: !prev[r.id] }))} />
          ))}
      </div>
    </div>
  );
}

function RigaTeamPercorso({ r, aperta, onToggle }) {
  const etichetta = (testo, colore, sfondo) => (
    <span style={{ display: "inline-block", fontSize: 10, fontWeight: 800, color: colore, background: sfondo || "transparent", border: "1px solid " + (sfondo ? colore + "55" : "var(--border2)"), borderRadius: 6, padding: "1px 6px", marginLeft: 6, verticalAlign: 2 }}>{testo}</span>
  );
  const meta = { fontSize: 12, color: "var(--muted)", marginBottom: 5 };
  return (
    <div style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden", opacity: r.attivo ? 1 : 0.6 }}>
      <button onClick={onToggle} aria-expanded={aperta}
        style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14, alignItems: "center", textAlign: "left", background: "none", border: "none", color: "inherit", padding: "14px 16px", cursor: "pointer", fontFamily: "inherit" }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 14, color: "var(--text)" }}>
            {r.nome}
            {r.diretto && etichetta("Diretto", "var(--muted)")}
            {!r.attivo && etichetta(r.statoMembro === "rimborsato" ? "Rimborsato" : "Mollato", "var(--muted)")}
            {r.contaFerma && etichetta("Ferma da un po'", AMBRA, AMBRA + "1f")}
          </div>
          <div style={{ fontSize: 11, color: "var(--muted)" }}>{quandoAggiornato(r.aggMs)}</div>
        </div>
        <div>
          <div style={meta}>
            <b style={{ color: "var(--text)" }}>{r.fatti} di {PERCORSO_CODICI.length} step</b>{" \u00b7 " + r.pct + "% \u00b7 " + (r.fase ? "Fase " + r.fase : "Completato")}
          </div>
          <BarraPercorso pct={r.pct} />
        </div>
        <div>
          <div style={meta}>
            Oggi: Inviti <b style={{ color: "var(--text)" }}>{r.inv}</b> {"\u00b7"} Follow-up <b style={{ color: "var(--text)" }}>{r.fup}/{OBIETTIVO_FUP}</b>
            {r.fup >= OBIETTIVO_FUP && <span style={{ color: VERDE, fontWeight: 800, marginLeft: 6 }}>{"\u2713"}</span>}
          </div>
          <div style={{ ...meta, marginBottom: 4 }}>
            Obiettivo follow-up {"\u00b7"} 7 giorni: <b style={{ color: "var(--text)" }}>{r.settimana} su 7</b>
          </div>
          <BarraPercorso pct={r.settimana / 7 * 100} />
        </div>
      </button>

      {aperta && (
        <div style={{ padding: "0 16px 16px", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
          {FASI_PERCORSO.map(f => (
            <div key={f.n} style={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text)", marginBottom: 8 }}>{f.titolo + " \u00b7 " + f.sotto}</div>
              {f.steps.map(s => {
                const fatto = !!r.steps[s.code];
                return (
                  <div key={s.code} style={{ display: "flex", gap: 8, fontSize: 12, padding: "3px 0", color: fatto ? "var(--text)" : "var(--muted)" }}>
                    <span style={{ width: 16, color: VERDE, fontWeight: 800 }}>{fatto ? "\u2713" : "\u00b7"}</span>
                    {s.nome}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Onboarding alternativo (tutti tranne la squadra sinistra di Dimitri).
// Struttura diversa da FASI_PERCORSO: box principali, sblocco non sequenziale -
// completando solo "ON BOARDING START" si sbloccano insieme gli altri due, che a
// loro volta contengono sottocartelle puramente organizzative (nessun blocco interno).
const FASI_ONBOARDING_ALT = [
  {
    n: 1,
    titolo: "ON BOARDING START",
    links: [
      { label: "Profili da seguire", url: "https://linktr.ee/profilidaseguire" },
      { label: "Applicazioni da scaricare", url: "https://linktr.ee/applicazionidascaricare" },
    ],
  },
  {
    n: 2,
    titolo: "INTRODUZIONE NETWORK",
    sottocartelle: [
      {
        titolo: "Fase 1",
        links: [
          { label: "Fascicolo THE M.A.P. (da scaricare e stampare)", url: "https://drive.google.com/file/d/1QwcBaFJHPjPC01OrH4XDckqIEamdAq0x/view?usp=sharing" },
          { label: "THE M.A.P. Percorso", url: "https://themap.click/map" },
        ],
      },
      {
        titolo: "Fase 2",
        links: [
          { label: "Consultant school", url: "https://www.myclick.space/c/consultant-school-7a1812" },
          { label: "Business 21 sec", url: "https://drive.google.com/file/d/1FzlONRV21lQ7jK0GQm8OM5sgkjGZ-bCb/view" },
        ],
      },
    ],
  },
  {
    n: 3,
    titolo: "PERCORSO TRADING",
    sottocartelle: [
      {
        titolo: "Percorso base",
        links: [
          { label: "WES BASE FOREX", url: "https://wowpowers.com/it/path/5eb74a1d-159b-4a39-b057-82da5e5fdd1d" },
          { label: "Come impostare Tradingview (telefono)", url: "https://drive.google.com/file/d/1GI33e_oC280eMvh7vWjvZJCQ1UJtyWiw/view" },
          { label: "Come impostare Tradingview (computer)", url: "https://drive.google.com/file/d/15tVs4xMkw24dqJFFbgZx4gJniLVueJyN/view" },
          { label: "Come utilizzare syntra (sala didattica)", url: "https://drive.google.com/file/d/1gV38c-vyGSDKgZrEF1ogsiDpy_nPdLx6/view" },
          { label: "Strategia Bande di Bollinger", url: "https://drive.google.com/file/d/1bqx-R0C8tzPJHR9eosA3cwEujMODmIXU/view" },
          { label: "Riassunto strategia bande PDF", url: "https://drive.google.com/file/d/1wUmE9n3c50MKyK1PaEMSWB6gPdxWC4V1/view" },
        ],
      },
      {
        titolo: "Percorso avanzato",
        links: [
          { label: "Da base a pro (seleziona voce playlist)", url: "https://wowpowers.com/it/stream-player/giuliano/livestream/1aaafeee-132e-48c6-8219-b017dc185275?reference=TOP_EDUCATORS" },
          { label: "Live Giuliano (Lun-Mar-Mer H13:00)", url: "https://wowpowers.com/it/stream-player/giuliano/livestream/1aaafeee-132e-48c6-8219-b017dc185275?reference=TOP_EDUCATORS" },
        ],
      },
    ],
  },
  {
    n: 4,
    titolo: "PERCORSO PAC/AZIONI",
    sottocartelle: [
      {
        titolo: "Fase 1",
        links: [
          { label: "WES Stocks Base", url: "https://wowpowers.com/it/path/f373ccd8-44de-4c8e-bccc-c8cf094d45ae" },
          { label: "WES Stocks Intermedio", url: "https://wowpowers.com/it/catalog/paths/a9779909-3dbe-4880-ac2d-75b9f4c42068" },
        ],
      },
      {
        titolo: "Fase 2",
        links: [
          { label: "Live Enrico", url: "https://wowpowers.com/it/stream-player/enrico/livestream/66107c76-302e-4d66-8c6a-4ce778b994bf?reference=TOP_EDUCATORS" },
          { label: "WES Stocks Avanzato", url: "https://wowpowers.com/it/path/73d9a573-2465-4e4a-bdd8-2607d5d08958" },
        ],
      },
      {
        titolo: "Fase 3",
        links: [
          { label: "Psicologia, basi e PAC - Click", url: "https://www.myclick.space/c/be-servizi-ita/sections/1099195/lessons/4189638" },
        ],
      },
    ],
  },
  {
    n: 5,
    titolo: "PERCORSO SAGEMASTER/CRYPTO",
    sottocartelle: [
      {
        titolo: "Fase 1",
        links: [
          { label: "Accedi a SAGEMASTER", url: "https://sfx.sagemaster.io/sign-in?next=%2F" },
          { label: "WES Crypto Base", url: "https://wowpowers.com/it/path/6e4e6247-1130-4b51-93bb-798393719f39" },
        ],
      },
      {
        titolo: "Fase 2",
        links: [
          { label: "Call onboarding: AI tools, breve/medio e lungo termine", url: "https://www.myclick.space/c/be-servizi-ita/sections/1099195/lessons/4189640" },
          { label: "Imposta la tua prima grid (step by step)", url: "https://drive.google.com/file/d/1Hlw_F1WBg1n2ZreTgETH-bd8LhV1FtSZ/view" },
        ],
      },
      {
        titolo: "Fase 3",
        links: [
          { label: "Live Pomarico (Domenica H20:00)", url: "https://wowpowers.com/it/stream-player/marco_p/livestream/1f5e6f30-5cd8-4522-98a5-e254fff735dd" },
        ],
      },
    ],
  },
];

export function ClienteView({ auth, onUpdateProfile, allProfiles, positions }) {
  // Determina se l'utente ricade nella squadra sinistra di Dimitri, risalendo l'intera
  // catena positioned_under (spillover incluso), non solo il collegamento diretto.
  // Calcolato SEMPRE (anche per Dimitri stesso, dove non viene usato) per rispettare
  // le regole degli hook: mai un return prima di un useMemo/useState.
  const squadraDimitri = useMemo(() => {
    if (!auth?.userId) return null;
    return getSquadraRelativeTo(DIMITRI_ID, auth.userId, allProfiles || [], positions || [], {});
  }, [auth?.userId, allProfiles, positions]);

  // Dimitri vede entrambi i percorsi con un selettore - vedi sotto.
  if (auth?.userId === DIMITRI_ID) {
    return <OnboardingDimitriPreview auth={auth} onUpdateProfile={onUpdateProfile} allProfiles={allProfiles} positions={positions} />;
  }

  // Squadra sinistra di Dimitri -> nuovo percorso a spunte. Tutti gli altri -> OnboardingAlt.
  // Nota: chi e' ancora in lista d'attesa (positioned_under = null) non ha squadra e vede
  // OnboardingAlt finche' non viene posizionato nell'albero.
  return squadraDimitri === "sinistra"
    ? <OnboardingPercorso auth={auth} onUpdateProfile={onUpdateProfile} allProfiles={allProfiles} positions={positions} />
    : <OnboardingAlt auth={auth} onUpdateProfile={onUpdateProfile} />;
}

// Solo per l'account di Dimitri: mostra entrambi i percorsi in sola visualizzazione.
// previewMode=true fa si' che non venga MAI chiamato onUpdateProfile - quindi i campi
// onboarding di Dimitri non vengono mai scritti da questa vista. La tab "Il mio team"
// del percorso invece e' reale: mostra la sua squadra sinistra, in sola lettura.
function OnboardingDimitriPreview({ auth, onUpdateProfile, allProfiles, positions }) {
  const [tab, setTab] = useState(1);

  return (
    <div>
      <div style={{ padding: "2rem 2.2rem 0", maxWidth: 1240, margin: "0 auto" }}>
        <SelettoreTab attivo={tab} onChange={setTab}
          tabs={[{ id: 1, label: "Onboarding 1" }, { id: 2, label: "Onboarding 2" }]} />
      </div>

      {tab === 1
        ? <OnboardingPercorso auth={auth} onUpdateProfile={onUpdateProfile} allProfiles={allProfiles} positions={positions} previewMode />
        : <OnboardingAlt auth={auth} onUpdateProfile={onUpdateProfile} previewMode />}
    </div>
  );
}

function OnboardingAlt({ auth, onUpdateProfile, previewMode }) {
  // onboarding_step qui ha solo 2 stati significativi: 1 = solo "ON BOARDING START"
  // sbloccato, 2 = tutto sbloccato (INTRODUZIONE NETWORK + PERCORSO TRADING). Stesso
  // campo DB usato dal vecchio onboarding classico (sostituito a dicembre 2026 da
  // OnboardingPercorso, che salva in profiles.percorso e non tocca questo campo).
  //
  // Il progresso PIU' IN PROFONDITA' (quale sottocartella e' sbloccata dentro
  // INTRODUZIONE NETWORK / PERCORSO TRADING, e quali link sono stati aperti) e' salvato
  // in profiles.onboarding_progress (jsonb), letto qui come valore iniziale dello state
  // e riscritto (in silenzio, senza toast) ad ogni click - sopravvive a reload/logout.
  //
  // previewMode (solo per Dimitri): bypassa tutti i controlli di sblocco/click,
  // mostra tutto gia' completato, e non chiama mai onUpdateProfile.
  const step = auth?.profile?.onboarding_step || 1;
  const sbloccatoTutto = previewMode || step >= 2;
  const [openId, setOpenId] = useState(sbloccatoTutto ? null : 1);

  const progressoSalvato = auth?.profile?.onboarding_progress || {};

  // Click sui link di "ON BOARDING START" (keyed by indice link)
  const [linkClickati, setLinkClickati] = useState(progressoSalvato.linkClickati || {});
  const linksFase1 = FASI_ONBOARDING_ALT[0].links;
  const tuttiClickatiFase1 = previewMode || linksFase1.every((_, i) => linkClickati[i]);

  // Per INTRODUZIONE NETWORK e PERCORSO TRADING (f.n con sottocartelle):
  // - subStep[n] = indice della sottocartella piu' avanzata sbloccata (0-based, default 0)
  // - openSub["n-idx"] = se quella sottocartella e' espansa (solo UI, non persistito)
  // - subLinkClickati["n-idx-linkIdx"] = se quel link e' stato aperto
  const [subStep, setSubStep] = useState(progressoSalvato.subStep || {});
  const [openSub, setOpenSub] = useState({});
  const [subLinkClickati, setSubLinkClickati] = useState(progressoSalvato.subLinkClickati || {});

  // Scrive il progresso su Supabase (silenzioso, nessun toast). Mai in previewMode.
  function salvaProgresso(patch) {
    if (previewMode) return;
    onUpdateProfile({
      onboarding_progress: {
        linkClickati: patch.linkClickati || linkClickati,
        subStep: patch.subStep || subStep,
        subLinkClickati: patch.subLinkClickati || subLinkClickati,
      },
    }, true);
  }

  function toggleFase(n) {
    const sbloccata = n === 1 || sbloccatoTutto;
    if (!sbloccata) return;
    setOpenId(prev => prev === n ? null : n);
  }

  function segnaLinkClickato(i) {
    const next = { ...linkClickati, [i]: true };
    setLinkClickati(next);
    salvaProgresso({ linkClickati: next });
  }

  function completaStart() {
    if (!tuttiClickatiFase1) return; // sicurezza extra, il bottone e' comunque disabilitato
    onUpdateProfile({ onboarding_step: 2 });
    setOpenId(2);
  }

  function subSbloccata(n, idx) {
    if (previewMode) return true;
    return idx <= (subStep[n] || 0);
  }

  function toggleSub(n, idx) {
    if (!subSbloccata(n, idx)) return;
    const key = n + "-" + idx;
    setOpenSub(prev => ({ ...prev, [key]: !prev[key] }));
  }

  function segnaSubLinkClickato(n, idx, li) {
    const next = { ...subLinkClickati, [n + "-" + idx + "-" + li]: true };
    setSubLinkClickati(next);
    salvaProgresso({ subLinkClickati: next });
  }

  function subTuttiClickati(n, idx, links) {
    if (previewMode) return true;
    return links.every((_, li) => subLinkClickati[n + "-" + idx + "-" + li]);
  }

  function completaSub(n, idx, totaleSottocartelle) {
    const nextSubStep = { ...subStep, [n]: Math.max(subStep[n] || 0, idx + 1) };
    setSubStep(nextSubStep);
    salvaProgresso({ subStep: nextSubStep });
    if (idx + 1 < totaleSottocartelle) {
      setOpenSub(prev => ({ ...prev, [n + "-" + idx]: false, [n + "-" + (idx + 1)]: true }));
    }
  }

  return (
    <div style={{ padding: "2rem 2.2rem", maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ fontWeight: 900, fontSize: 24, color: "var(--text)", marginBottom: 6 }}>Onboarding</h1>
      <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 24 }}>
        {sbloccatoTutto ? "Percorso completo sbloccato." : "Completa \"ON BOARDING START\" per sbloccare il resto."}
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {FASI_ONBOARDING_ALT.map(f => {
          const sbloccata = f.n === 1 || sbloccatoTutto;
          const completata = previewMode ? true : (f.n === 1
            ? sbloccatoTutto
            : (f.sottocartelle ? (subStep[f.n] || 0) >= f.sottocartelle.length - 1 : false));
          const isOpen = openId === f.n;

          return (
            <div key={f.n} style={{
              background: "var(--bg2)",
              border: "1px solid " + (isOpen ? "var(--a1-25)" : "var(--border)"),
              borderRadius: 14, overflow: "hidden",
              opacity: sbloccata ? 1 : 0.55, transition: "opacity .2s",
            }}>
              <button onClick={() => toggleFase(f.n)} disabled={!sbloccata}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "16px 18px", background: "none", border: "none", cursor: sbloccata ? "pointer" : "not-allowed", textAlign: "left", fontFamily: "inherit" }}>
                <div style={{
                  width: 34, height: 34, borderRadius: "50%",
                  background: completata ? "#10b98120" : sbloccata ? "var(--a1-13)" : "var(--bg3)",
                  border: "1px solid " + (completata ? "#10b98140" : sbloccata ? "var(--a1-25)" : "var(--border2)"),
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  fontWeight: 800, fontSize: 14,
                  color: completata ? "#10b981" : sbloccata ? "var(--a2)" : "var(--border2)",
                }}>
                  {completata ? "\u2713" : f.n}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: sbloccata ? "var(--text)" : "var(--border2)" }}>{f.titolo}</div>
                  {!sbloccata && <div style={{ fontSize: 11, color: "var(--border2)", marginTop: 2 }}>Completa "ON BOARDING START" per sbloccare</div>}
                </div>
                {sbloccata && (
                  <span style={{ color: "var(--muted)", fontSize: 18, transform: isOpen ? "rotate(90deg)" : "none", transition: "transform .2s" }}>{"\u203a"}</span>
                )}
              </button>

              {isOpen && (
                <div style={{ padding: "0 18px 18px 18px" }}>
                  {f.links && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 8 }}>
                      {f.links.map((l, i) => {
                        const clickato = previewMode || !!linkClickati[i];
                        return (
                          <a key={i} href={l.url} target="_blank" rel="noopener noreferrer"
                            onClick={() => segnaLinkClickato(i)}
                            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 10, color: "var(--a2)", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <span style={{
                                width: 16, height: 16, borderRadius: "50%", flexShrink: 0,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: 10, fontWeight: 800,
                                background: clickato ? "#10b98130" : "var(--bg2)",
                                border: "1px solid " + (clickato ? "#10b98150" : "var(--border2)"),
                                color: clickato ? "#10b981" : "var(--muted)",
                              }}>
                                {clickato ? "\u2713" : ""}
                              </span>
                              {l.label}
                            </span>
                            <span style={{ color: "var(--muted)", fontSize: 14 }}>{"\u2197"}</span>
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {f.sottocartelle && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {f.sottocartelle.map((sc, idx) => {
                        const subOpen = !!openSub[f.n + "-" + idx];
                        const scSbloccata = subSbloccata(f.n, idx);
                        const scCompletata = previewMode || idx < (subStep[f.n] || 0);
                        const scTuttiClickati = subTuttiClickati(f.n, idx, sc.links);
                        const isUltima = idx === f.sottocartelle.length - 1;

                        return (
                          <div key={f.n + "-" + idx} style={{
                            background: "var(--bg3)",
                            border: "1px solid var(--border2)",
                            borderRadius: 10, overflow: "hidden",
                            opacity: scSbloccata ? 1 : 0.55, transition: "opacity .2s",
                          }}>
                            <button onClick={() => toggleSub(f.n, idx)} disabled={!scSbloccata}
                              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", background: "none", border: "none", cursor: scSbloccata ? "pointer" : "not-allowed", textAlign: "left", fontFamily: "inherit" }}>
                              <span style={{
                                width: 20, height: 20, borderRadius: "50%", flexShrink: 0,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: 10, fontWeight: 800,
                                background: scCompletata ? "#10b98120" : "var(--bg2)",
                                border: "1px solid " + (scCompletata ? "#10b98140" : "var(--border2)"),
                                color: scCompletata ? "#10b981" : "var(--muted)",
                              }}>
                                {scCompletata ? "\u2713" : idx + 1}
                              </span>
                              <span style={{ flex: 1, fontWeight: 700, fontSize: 13, color: scSbloccata ? "var(--text)" : "var(--border2)" }}>
                                {sc.titolo}
                                {!scSbloccata && <span style={{ display: "block", fontSize: 10.5, color: "var(--border2)", fontWeight: 500, marginTop: 1 }}>Completa la sottocartella precedente per sbloccare</span>}
                              </span>
                              {scSbloccata && (
                                <span style={{ color: "var(--muted)", fontSize: 14, transform: subOpen ? "rotate(90deg)" : "none", transition: "transform .2s" }}>{"\u203a"}</span>
                              )}
                            </button>
                            {subOpen && scSbloccata && (
                              <div style={{ padding: "0 14px 12px 14px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: isUltima ? 0 : 8 }}>
                                  {sc.links.map((l, li) => {
                                    const clickato = previewMode || !!subLinkClickati[f.n + "-" + idx + "-" + li];
                                    return (
                                      <a key={li} href={l.url} target="_blank" rel="noopener noreferrer"
                                        onClick={() => segnaSubLinkClickato(f.n, idx, li)}
                                        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "var(--bg2)", border: "1px solid var(--border2)", borderRadius: 10, color: "var(--a2)", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
                                        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                          <span style={{
                                            width: 16, height: 16, borderRadius: "50%", flexShrink: 0,
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            fontSize: 10, fontWeight: 800,
                                            background: clickato ? "#10b98130" : "var(--bg3)",
                                            border: "1px solid " + (clickato ? "#10b98150" : "var(--border2)"),
                                            color: clickato ? "#10b981" : "var(--muted)",
                                          }}>
                                            {clickato ? "\u2713" : ""}
                                          </span>
                                          {l.label}
                                        </span>
                                        <span style={{ color: "var(--muted)", fontSize: 14 }}>{"\u2197"}</span>
                                      </a>
                                    );
                                  })}
                                </div>

                                {!isUltima && !scCompletata && !previewMode && (
                                  <div style={{ marginTop: 6 }}>
                                    {!scTuttiClickati && (
                                      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
                                        Apri tutti i link ({sc.links.filter((_, li) => subLinkClickati[f.n + "-" + idx + "-" + li]).length}/{sc.links.length}) per sbloccare la prossima
                                      </div>
                                    )}
                                    <button onClick={() => scTuttiClickati && completaSub(f.n, idx, f.sottocartelle.length)} disabled={!scTuttiClickati}
                                      style={{
                                        padding: "8px 16px",
                                        background: scTuttiClickati ? "linear-gradient(135deg,var(--a1),var(--a2))" : "var(--bg2)",
                                        color: scTuttiClickati ? "#fff" : "var(--border2)",
                                        border: "1px solid " + (scTuttiClickati ? "transparent" : "var(--border2)"),
                                        borderRadius: 10, cursor: scTuttiClickati ? "pointer" : "not-allowed",
                                        fontWeight: 800, fontSize: 12.5,
                                      }}>
                                      Fatto, sblocca la prossima
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {f.n === 1 && !completata && (
                    <div style={{ marginTop: 6 }}>
                      {!tuttiClickatiFase1 && (
                        <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
                          Apri tutti i link ({linksFase1.filter((_, i) => linkClickati[i]).length}/{linksFase1.length}) per sbloccare il resto
                        </div>
                      )}
                      <button onClick={completaStart} disabled={!tuttiClickatiFase1}
                        style={{
                          padding: "9px 18px",
                          background: tuttiClickatiFase1 ? "linear-gradient(135deg,var(--a1),var(--a2))" : "var(--bg3)",
                          color: tuttiClickatiFase1 ? "#fff" : "var(--border2)",
                          border: "1px solid " + (tuttiClickatiFase1 ? "transparent" : "var(--border2)"),
                          borderRadius: 10, cursor: tuttiClickatiFase1 ? "pointer" : "not-allowed",
                          fontWeight: 800, fontSize: 13,
                        }}>
                        Fatto, sblocca il resto
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}