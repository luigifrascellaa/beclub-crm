// ══════════════════════════════════════════════════════════════
// Lista.jsx — Lista prospect (filtri fase/fonte/ciclo/città/interesse/
// percorso/membro/squadra, tabella) + ChatCounterButton.
// Estratto da App.jsx. Costanti e helper puri stanno in ../shared.jsx.
// ══════════════════════════════════════════════════════════════
import { useState, useEffect } from "react";
import {
  Av, CICLO_NUMS, FASE_CLR, FASE_LABEL, FASI_FUNNEL, FASI_SPECIALI,
  FONTI, INTERESSE, coloreRigaBase,
  FrecceCronologia,
  CICLI, cicloOrigine, cicliRiportati, cicloSpunta, spuntaContaInCiclo,
} from "../shared";

function chatColor(pct) {
  if (pct >= 100) return { bg:"#10b981", glow:"#10b98155", label:"Completato!" };
  if (pct >= 75)  return { bg:"#34d399", glow:"#34d39955", label:"Quasi fatto" };
  if (pct >= 50)  return { bg:"#facc15", glow:"#facc1555", label:"A metà strada" };
  if (pct >= 25)  return { bg:"#f97316", glow:"#f9731655", label:"Continua così" };
  return             { bg:"#ef4444", glow:"#ef444455", label:"Appena iniziato" };
}

function ChatCounterButton() {
  const [stage, setStage] = useState("idle"); // idle | ask | counting | done
  const [total, setTotal] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(()=>{
    if (stage!=="counting") return;
    const t = setInterval(()=>setElapsed(Date.now()-startTime),1000);
    return ()=>clearInterval(t);
  },[stage,startTime]);

  function fmtTime(ms) {
    const s = Math.floor(ms/1000);
    const m = Math.floor(s/60);
    const ss = s%60;
    return String(m).padStart(2,"0")+":"+String(ss).padStart(2,"0");
  }

  function confirmStart() {
    const n = parseInt(total,10);
    if (!n || n<1) return;
    setRemaining(n);
    setStartTime(Date.now());
    setElapsed(0);
    setStage("counting");
  }

  function tap() {
    setRemaining(r=>{
      const next = Math.max(0, r-1);
      if (next===0) { setStage("done"); }
      return next;
    });
  }

  function reset() {
    setStage("idle"); setTotal(""); setRemaining(0); setStartTime(null); setElapsed(0);
  }

  const totalN = parseInt(total,10) || remaining || 1;
  const done = (totalN - remaining);
  const pct = totalN>0 ? Math.round((done/totalN)*100) : 0;
  const c = chatColor(stage==="done"?100:pct);

  return (
    <>
      <button onClick={()=>setStage("ask")} style={{padding:"9px 16px",fontSize:12,fontWeight:800,background:"var(--bg3)",color:"var(--a2)",border:"1px solid var(--border2)",borderRadius:10,cursor:"pointer",display:"flex",alignItems:"center",gap:6}}>
        💬 Chat aperte
      </button>

      {stage==="ask" && (
        <div onClick={()=>setStage("idle")} style={{position:"fixed",inset:0,background:"#00000090",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:2000}}>
          <div onClick={e=>e.stopPropagation()} style={{background:"var(--bg2)",border:"1px solid var(--border2)",borderRadius:18,padding:"2rem",maxWidth:320,width:"90%",textAlign:"center"}}>
            <div style={{fontSize:15,fontWeight:800,color:"var(--text)",marginBottom:16}}>Quante chat vuoi aprire oggi?</div>
            <input type="number" min="1" autoFocus value={total} onChange={e=>setTotal(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&confirmStart()}
              placeholder="es. 20" style={{textAlign:"center",fontSize:20,fontWeight:800,marginBottom:16}} />
            <div style={{display:"flex",gap:9,justifyContent:"center"}}>
              <button onClick={()=>setStage("idle")} style={{padding:"9px 16px",background:"var(--bg3)",color:"var(--muted)",border:"1px solid var(--border2)",borderRadius:9,cursor:"pointer",fontWeight:700,fontSize:13}}>Annulla</button>
              <button onClick={confirmStart} style={{padding:"9px 22px",background:"linear-gradient(135deg,var(--a1),var(--a2))",color:"#fff",border:"none",borderRadius:9,cursor:"pointer",fontWeight:800,fontSize:13}}>Inizia</button>
            </div>
          </div>
        </div>
      )}

      {stage==="counting" && (
        <div style={{position:"fixed",inset:0,background:"#00000095",backdropFilter:"blur(10px)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",zIndex:2000,gap:22}}>
          <button onClick={()=>{setStage("idle")}} style={{position:"absolute",top:20,right:24,background:"var(--bg3)",border:"1px solid var(--border2)",borderRadius:9,color:"var(--muted)",padding:"7px 14px",cursor:"pointer",fontWeight:700,fontSize:12}}>Chiudi</button>

          <div style={{fontSize:13,fontWeight:700,color:"var(--muted)",letterSpacing:1}}>{c.label}</div>
          <div style={{fontSize:34,fontWeight:900,color:"var(--text)",fontVariantNumeric:"tabular-nums",letterSpacing:-1}}>{fmtTime(elapsed)}</div>

          <button onClick={tap} style={{
              width:220,height:220,borderRadius:"50%",border:"none",cursor:"pointer",
              background:"radial-gradient(circle at 35% 30%,"+c.bg+"ee,"+c.bg+")",
              boxShadow:"0 0 60px "+c.glow+", inset 0 -8px 20px rgba(0,0,0,.25)",
              display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
              transition:"background .4s ease, box-shadow .4s ease",
            }}>
            <div style={{fontSize:64,fontWeight:900,color:"#fff",lineHeight:1,textShadow:"0 2px 8px rgba(0,0,0,.3)"}}>{remaining}</div>
            <div style={{fontSize:12,fontWeight:700,color:"#ffffffcc",marginTop:6,letterSpacing:1}}>rimaste · tocca</div>
          </button>

          <div style={{fontSize:12,color:"var(--muted)"}}>{done} su {totalN} completate · {pct}%</div>
        </div>
      )}

      {stage==="done" && (
        <div style={{position:"fixed",inset:0,background:"#00000095",backdropFilter:"blur(10px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:2000}}>
          <div style={{background:"var(--bg2)",border:"1px solid #10b98150",borderRadius:20,padding:"2.4rem 2rem",maxWidth:340,width:"90%",textAlign:"center",boxShadow:"0 0 60px #10b98130"}}>
            <div style={{fontSize:44,marginBottom:10}}>🎉</div>
            <div style={{fontSize:19,fontWeight:900,color:"#10b981",marginBottom:8}}>Complimenti!</div>
            <div style={{fontSize:13,color:"var(--text)",marginBottom:4}}>Hai completato le tue {totalN} chat di oggi</div>
            <div style={{fontSize:12,color:"var(--muted)",marginBottom:20}}>in {fmtTime(elapsed)}</div>
            <button onClick={reset} style={{padding:"10px 24px",background:"linear-gradient(135deg,#10b981,#059669)",color:"#fff",border:"none",borderRadius:10,cursor:"pointer",fontWeight:800,fontSize:13}}>Chiudi</button>
          </div>
        </div>
      )}
    </>
  );
}
// ─────────────────────────────────────────────────────────────────

// Presenza diretta di una fase nello storico. NON usa reachedEver di shared.jsx:
// quella funzione considera CONOSCITIVA raggiunta se c'e' FUP1, un'assunzione
// sequenziale che qui falserebbe la spunta (casella vuota ma conteggiata).
const hasFase = (p, f) => (p.storico||[]).some(s => s.fase === f);

// Riga della griglia. Componente separato perche' le note hanno uno stato locale
// (si scrive liberamente e si salva sull'uscita dal campo): tenerlo nel padre
// farebbe ripartire un render dell'intera lista a ogni carattere digitato.
// Cella di spunta. Niente <input type="checkbox">: il controllo nativo di macOS
// e' un rettangolo bianco pieno, cioe' la cosa piu' luminosa in una UI scura —
// il vuoto griderebbe piu' del pieno. Qui il non-fatto e' un contorno appena
// percepibile e il fatto e' l'unica cosa colorata.
// Il fondo tinto della cella spuntata non e' decorazione: celle contigue si
// saldano e la riga si legge come una barra di avanzamento senza contare nulla.
// altroCiclo: la spunta c'e' ma e' stata messa in un altro ciclo (persona riportata).
// Resta visibile ma attenuata, con il numero del ciclo al posto della V, e non entra
// nei contatori: si vede tutto il percorso senza contare due volte la stessa cosa.
function CellaFase({ p, fase, attiva, altroCiclo, editabile, onToggle, cellStyle }) {
  const clr = FASE_CLR[fase];
  const attenuata = attiva && !!altroCiclo;
  return (
    <td style={{ ...cellStyle, padding: 0, textAlign: "center" }}>
      <button
        type="button"
        onClick={() => editabile && onToggle(p, fase, !attiva)}
        disabled={!editabile}
        aria-pressed={attiva}
        aria-label={FASE_LABEL[fase] + " " + (p.nome || "")}
        title={attenuata ? FASE_LABEL[fase] + " fatta nel ciclo " + altroCiclo + " \u00b7 non conta in questo ciclo" : editabile ? FASE_LABEL[fase] : "Prospect di un altro membro: apri il dettaglio"}
        style={{
          width: 18, height: 18, padding: 0, margin: "10px auto", display: "block",
          borderRadius: 5, cursor: editabile ? "pointer" : "default",
          background: attenuata ? clr + "38" : attiva ? clr : "transparent",
          border: "1px solid " + (attenuata ? clr + "70" : attiva ? clr : "var(--border2)"),
          opacity: editabile ? 1 : .4,
          transition: "background .12s ease, border-color .12s ease",
          position: "relative",
        }}
      >
        {attenuata && (
          <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8.5, fontWeight: 700, color: "var(--muted)", fontVariantNumeric: "tabular-nums", letterSpacing: -0.3 }}>{altroCiclo}</span>
        )}
        {attiva && !attenuata && (
          <svg viewBox="0 0 16 16" width="11" height="11" style={{ position: "absolute", top: 2, left: 2 }} aria-hidden="true">
            <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </td>
  );
}

// Tasto "passa al prossimo ciclo". Il ciclo di destinazione e' quello dopo il ciclo che
// stai guardando; con "Tutti i cicli" e' quello dopo l'ultimo in cui la persona compare.
// Se e' gia' stata passata li', il tasto diventa "In 85" e un click annulla.
function CellaCiclo({ p, vista, editabile, onPassa, cellStyle }) {
  const riportati = cicliRiportati(p);
  const ultimo = Math.max(cicloOrigine(p) || 0, ...riportati);
  const target = vista ? vista + 1 : ultimo + 1;
  const esiste = CICLI.some(r => r[0] === target);
  const gia = riportati.includes(target);
  return (
    <td style={{ ...cellStyle, padding: "4px 4px 4px 10px", textAlign: "center" }}>
      {editabile && esiste && onPassa && (
        <button type="button" onClick={() => onPassa(p, target, !gia)}
          title={gia
            ? "Togli dal ciclo " + target
            : "Passa al ciclo " + target + ": resta conosciuto nel ciclo " + (cicloOrigine(p) || "\u2014") + ", le spunte vecchie non contano due volte"}
          style={{
            padding: "4px 9px", borderRadius: 7, fontSize: 11, fontWeight: 700, fontFamily: "inherit",
            whiteSpace: "nowrap", cursor: "pointer", fontVariantNumeric: "tabular-nums",
            background: gia ? "transparent" : "var(--bg3)",
            color: gia ? "var(--muted)" : "var(--a2)",
            border: "1px " + (gia ? "dashed" : "solid") + " var(--border2)",
          }}>
          {gia ? "In " + target : "\u2192 " + target}
        </button>
      )}
    </td>
  );
}

function RigaGriglia({ p, listaMode, vista, editabile, onOpen, onToggleFase, onSaveNote, onPassaCiclo }) {
  const origine = cicloOrigine(p);
  const daAltroCiclo = !!vista && origine !== vista;
  const [nota, setNota] = useState(p.note || "");
  const [notaAttiva, setNotaAttiva] = useState(false);
  useEffect(() => { setNota(p.note || ""); }, [p.id, p.note]);
  const speciale = FASI_SPECIALI.includes(p.fase);
  const base = coloreRigaBase(p.fase);

  // Il colore sta concentrato a sinistra, non spalmato sulla riga: una striscia
  // larga 1400px tinta di giallo saturo diventa un banner di avviso, non un dato.
  // Concentrato su poca area il colore puo' stare a saturazione piena senza pesare,
  // e la zona delle caselle resta neutra cosi' le spunte si leggono pulite.
  // La sfumatura sta SOLO nella cella del nome: un gradiente applicato a ogni <td>
  // ripartirebbe da capo in ognuna, a bande.
  const cellStyle = { borderTop: "1px solid var(--riga)", borderBottom: "1px solid var(--riga)" };

  return (
    <tr>
      <td style={{
        ...cellStyle, padding: "6px 14px 6px 11px", position: "sticky", left: 0, zIndex: 1,
        // 5px e non 3: e' l'unico punto in cui il colore sta al 100%, ed e' li' che
        // due verdi vicini si distinguono davvero.
        borderLeft: "5px solid " + (base || "var(--border2)"),
        backgroundColor: "var(--bg2)",
        backgroundImage: base ? "linear-gradient(90deg," + base + "2e, transparent)" : "none",
      }}>
        <div onClick={() => onOpen(p)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", minWidth: 180 }}>
          <Av n={p.nome} c={p.cognome} color={base || "var(--border2)"} size={32} soft />
          <div style={{ overflow: "hidden", lineHeight: 1.25 }}>
            <div style={{ color: "var(--text)", fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>{p.nome} {p.cognome}</div>
            {(speciale || daAltroCiclo) && (
              <div style={{ fontSize: 10, fontWeight: 600, marginTop: 1, whiteSpace: "nowrap" }}>
                {speciale && <span style={{ color: base || "var(--muted)" }}>{FASE_LABEL[p.fase]}</span>}
                {speciale && daAltroCiclo && <span style={{ color: "var(--muted)" }}> {"\u00b7"} </span>}
                {daAltroCiclo && <span style={{ color: "var(--muted)" }}>da C{origine || "?"}</span>}
              </div>
            )}
          </div>
        </div>
      </td>
      {listaMode !== "personale" && (
        <td style={{ ...cellStyle, padding: "6px 10px" }}>
          {/* In Totali convivono i tuoi e quelli del team: i tuoi non hanno _userId
              (vivono in `data`), quindi senza questo ramo la colonna mostrerebbe un trattino. */}
          <span style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap" }}>{p._userId ? (p._ownerName || "\u2014") : "Tu"}</span>
        </td>
      )}
      {FASI_FUNNEL.map(f => {
        const attiva = hasFase(p, f);
        const altro = attiva && vista && !spuntaContaInCiclo(p, f, vista) ? cicloSpunta(p, f) : null;
        return <CellaFase key={f} p={p} fase={f} attiva={attiva} altroCiclo={altro} editabile={editabile} onToggle={onToggleFase} cellStyle={cellStyle} />;
      })}
      <CellaCiclo p={p} vista={vista} editabile={editabile} onPassa={onPassaCiclo} cellStyle={cellStyle} />
      <td style={{ ...cellStyle, padding: "4px 8px 4px 16px", minWidth: 240 }}>
        <input
          value={nota} disabled={!editabile}
          onChange={e => setNota(e.target.value)}
          onFocus={() => setNotaAttiva(true)}
          onBlur={() => { setNotaAttiva(false); onSaveNote(p, nota); }}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          placeholder={editabile && notaAttiva ? "Scrivi una nota" : ""}
          style={{
            width: "100%", background: notaAttiva ? "var(--bg3)" : "transparent",
            border: "1px solid " + (notaAttiva ? "var(--border2)" : "transparent"),
            borderRadius: 7, padding: "5px 9px", color: nota ? "var(--text)" : "var(--muted)",
            fontSize: 12, fontFamily: "inherit", transition: "background .12s ease, border-color .12s ease",
          }}
        />
      </td>
      <td style={{ ...cellStyle, padding: "6px 14px 6px 0", color: "var(--border2)", fontSize: 15, cursor: "pointer" }} onClick={() => onOpen(p)}>{"\u203a"}</td>
    </tr>
  );
}

export function Lista({ prospects, total, search, setSearch, fFase, setFFase, fFonte, setFFonte, fCiclo, setFCiclo, fCitta, setFCitta, fInteresse, setFInteresse, fPercorso, setFPercorso, fMembro, setFMembro, fSquadra, setFSquadra, sortBy, setSortBy, downline, auth, onOpen, onAdd, onToggleFase, onSaveNote, onPassaCiclo, cronologia, listaMode, setListaMode, hasTeam }) {
  // contatori di colonna: contano solo le righe visibili (cioe' filtrate), cosi'
  // il numero risponde sempre alla domanda "quante ne ho fatte in questo filtro"
  // Con un ciclo selezionato, le spunte fatte in un altro ciclo da chi e' stato riportato
  // non contano: si vedono attenuate ma il numero resta quello vero del ciclo.
  const vista = fCiclo ? Number(fCiclo) : null;
  const conteggi = {};
  FASI_FUNNEL.forEach(f => { conteggi[f] = prospects.filter(p => hasFase(p,f) && spuntaContaInCiclo(p,f,vista)).length; });
  return (
    <div style={{padding:"2rem 2.2rem",maxWidth:1280,margin:"0 auto"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.4rem",flexWrap:"wrap",gap:12}}>
        <div>
          <h1 style={{fontWeight:900,fontSize:26,color:"var(--text)",letterSpacing:-0.8}}>Prospect</h1>
          <p style={{color:"var(--muted)",fontSize:12,marginTop:3}}>{prospects.length} di {total} visualizzati</p>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <FrecceCronologia cronologia={cronologia} />
          {hasTeam && (
            <div style={{display:"flex",background:"var(--bg3)",borderRadius:10,padding:4,border:"1px solid var(--border)"}}>
              {["personale","team","totali"].map(m=>(
                <button key={m} onClick={()=>setListaMode(m)}
                  style={{padding:"6px 14px",borderRadius:8,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,fontFamily:"inherit",background:listaMode===m?"var(--bg4)":"transparent",color:listaMode===m?"var(--a2)":"var(--muted)",boxShadow:listaMode===m?"inset 0 0 0 1px var(--sidebar-border)":"none"}}>
                  {m==="personale"?" Personale":m==="team"?" Team":" Totali"}
                </button>
              ))}
            </div>
          )}
          <ChatCounterButton />
          <button onClick={onAdd} style={{padding:"9px 18px",fontSize:13,fontWeight:800,background:"linear-gradient(135deg,var(--a1),var(--a2))",color:"#fff",border:"none",borderRadius:10,cursor:"pointer"}}>+ Aggiungi</button>
        </div>
      </div>
      <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap"}}>
        <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{flex:1,minWidth:130}}>
          <option value="fase">Ordine per fase</option>
          <option value="data">Data (recente prima)</option>
          <option value="alfa">Alfabetico</option>
          <option value="followup">Follow-up urgente</option>
        </select>
        <input placeholder="Cerca..." value={search} onChange={e=>setSearch(e.target.value)} style={{flex:2,minWidth:200}} />
        <select value={fFase} onChange={e=>setFFase(e.target.value)} style={{flex:1,minWidth:130}}>
          <option value="">Tutte le fasi</option>
          <optgroup label="Funnel">{FASI_FUNNEL.map(f=><option key={f} value={f}>{FASE_LABEL[f]}</option>)}</optgroup>
          <optgroup label="Speciali">{FASI_SPECIALI.map(f=><option key={f} value={f}>{FASE_LABEL[f]}</option>)}</optgroup>
        </select>
        <select value={fFonte} onChange={e=>setFFonte(e.target.value)} style={{flex:1,minWidth:120}}><option value="">Tutte le fonti</option>{FONTI.map(f=><option key={f}>{f}</option>)}</select>
        <select value={fCiclo} onChange={e=>setFCiclo(e.target.value)} style={{flex:1,minWidth:140}}><option value="">Tutti i cicli</option>{CICLO_NUMS.map(c=><option key={c} value={c}>Ciclo {c}</option>)}</select>
        <input value={fCitta} onChange={e=>setFCitta(e.target.value)} placeholder="Filtra per citta..." style={{flex:1,minWidth:130}} />
        <select value={fInteresse} onChange={e=>setFInteresse(e.target.value)} style={{flex:1,minWidth:120}}>
          <option value="">Tutto l interesse</option>
          {INTERESSE.map(v=><option key={v} value={v}>{v}</option>)}
        </select>
        <select value={fPercorso} onChange={e=>setFPercorso(e.target.value)} style={{flex:1,minWidth:140}}>
          <option value="">In e non in percorso</option>
          <option value="in_percorso">In percorso</option>
          <option value="non_in_percorso">Non in percorso</option>
        </select>
        {listaMode!=="personale" && (
          <select value={fSquadra} onChange={e=>setFSquadra(e.target.value)} style={{flex:1,minWidth:140}}>
            <option value="">Tutte le squadre</option>
            <option value="sinistra">Squadra sinistra</option>
            <option value="destra">Squadra destra</option>
          </select>
        )}
        {listaMode!=="personale" && (
          <select value={fMembro} onChange={e=>setFMembro(e.target.value)} style={{flex:1,minWidth:150}}>
            <option value="">Tutti i membri</option>
            <option value={auth?.userId}>Solo i miei</option>
            {(downline||[]).map(m=>(
              <option key={m.id} value={m.id}>{m.nome||""} {m.cognome||""}</option>
            ))}
          </select>
        )}
      </div>
      {prospects.length===0
        ?<div style={{textAlign:"center",padding:"4rem",color:"var(--border2)"}}><div style={{fontSize:44,marginBottom:12}}></div>{total>0
            /* ci sono prospect ma i filtri li nascondono tutti: dire "aggiungi il primo"
               sarebbe falso e sembrerebbe una perdita di dati. Il filtro del ciclo e' attivo
               di default, quindi e' il caso piu' probabile: si offre l'uscita con un clic. */
            ?<><p style={{fontSize:14,marginBottom:14}}>Nessun prospect con questi filtri</p>{fCiclo&&<button onClick={()=>setFCiclo("")} style={{padding:"9px 20px",fontSize:13,fontWeight:800,background:"var(--bg4)",color:"var(--a2)",border:"1px solid var(--border2)",borderRadius:10,cursor:"pointer"}}>Mostra tutti i cicli</button>}</>
            :<><p style={{fontSize:14,marginBottom:14}}>Nessun prospect trovato</p><button onClick={onAdd} style={{padding:"9px 20px",fontSize:13,fontWeight:800,background:"linear-gradient(135deg,var(--a1),var(--a2))",color:"#fff",border:"none",borderRadius:10,cursor:"pointer"}}>Aggiungi il primo</button></>}</div>
        :<div className="tbl-wrap" style={{background:"var(--bg2)",border:"1px solid var(--border)",borderRadius:14,overflowX:"auto"}}>
          {/* borderCollapse separate + borderSpacing verticale: e' quello che stacca
              le righe una dall'altra e permette angoli arrotondati e bordi colorati
              per riga. Con "collapse" le righe restano incollate e la tinta diventa
              un blocco continuo in cui non si distingue piu' una persona dall'altra. */}
          <table style={{width:"100%",borderCollapse:"collapse",minWidth:960}}>
            <thead>
              <tr>
                <th style={{textAlign:"left",color:"var(--muted)",fontWeight:600,fontSize:11,padding:"4px 14px 10px",whiteSpace:"nowrap",position:"sticky",left:0,background:"var(--bg2)",zIndex:2}}>Prospect</th>
                {listaMode!=="personale" && <th style={{textAlign:"left",color:"var(--muted)",fontWeight:600,fontSize:11,padding:"11px 10px",whiteSpace:"nowrap"}}>Di</th>}
                {FASI_FUNNEL.map(f=>(
                  // una sola cosa colorata per colonna: il contatore. L'etichetta resta
                  // grigia, altrimenti testa e numero si fanno concorrenza.
                  <th key={f} style={{padding:"4px 4px 10px",minWidth:62,verticalAlign:"bottom"}}>
                    <div style={{fontSize:10,fontWeight:600,color:"var(--muted)",whiteSpace:"nowrap",textAlign:"center"}}>{FASE_LABEL[f]}</div>
                    <div style={{marginTop:2,textAlign:"center",fontSize:14,fontWeight:800,fontVariantNumeric:"tabular-nums",color:conteggi[f]>0?FASE_CLR[f]:"var(--border2)"}}>{conteggi[f]}</div>
                  </th>
                ))}
                <th style={{color:"var(--muted)",fontWeight:600,fontSize:10,padding:"4px 4px 10px 10px",verticalAlign:"bottom",whiteSpace:"nowrap"}}>Ciclo</th>
                <th style={{textAlign:"left",color:"var(--muted)",fontWeight:600,fontSize:11,padding:"11px 8px 11px 16px",minWidth:240}}>Note</th>
                <th style={{padding:"11px 14px 11px 0"}}></th>
              </tr>
            </thead>
            <tbody>{prospects.map(p=>(
              <RigaGriglia key={p.id} p={p} listaMode={listaMode} vista={vista}
                editabile={!p._userId || p._userId===auth?.userId || !!auth?.profile?.is_leader}
                onOpen={onOpen} onToggleFase={onToggleFase} onSaveNote={onSaveNote} onPassaCiclo={onPassaCiclo} />
            ))}</tbody>
          </table>
        </div>
      }
    </div>
  );
}