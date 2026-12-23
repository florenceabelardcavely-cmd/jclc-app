import React, { useState, useMemo } from "react";

// ══════════════════════════════════════════════════
//  RECHERCHE RAPIDE DANS LA BIBLIOTHÈQUE (onglet Musicien)
//  Cherche dans le titre d'abord, puis dans les paroles, sans tenir compte des accents.
// ══════════════════════════════════════════════════
const norm=t=>(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’`]/g,"'").toLowerCase().trim();

export function searchSongs(index,query,max=20){
  const q=norm(query);
  if(q.length<2)return[];
  const starts=[],titles=[],lyrics=[];
  index.forEach(e=>{
    if(e.title.startsWith(q))starts.push(e.song);
    else if(e.title.includes(q))titles.push(e.song);
    else if(e.lyrics.includes(q))lyrics.push(e.song);
  });
  return[...starts,...titles,...lyrics].slice(0,max);
}

export function SongSearch({songs,onPick,onShare,sharedIds,keysFor,dark}){
  const [q,setQ]=useState("");
  const [askKey,setAskKey]=useState(null); // chant dont on choisit la tonalité avant de l'ajouter pour tous
  const index=useMemo(()=>[...(songs||[])]
    .sort((a,b)=>(a.title||"").localeCompare(b.title||"","fr",{sensitivity:"base"}))
    .map(song=>({
      song,
      title:norm(song.title),
      lyrics:norm((song.sections||[]).flatMap(s=>(s.lines||[]).filter(l=>l.k!=="chord").map(l=>l.t)).join(" ").replace(/\s+/g," ")),
    })),[songs]);
  const results=useMemo(()=>searchSongs(index,q),[index,q]);
  const active=norm(q).length>=2;
  const bd=dark?"rgba(255,255,255,.15)":"var(--brd,#e2e8f0)";
  return(
    <div>
      <div style={{position:"relative"}}>
        <input value={q} onChange={e=>setQ(e.target.value)} aria-label="Chercher un chant dans la bibliothèque"
          placeholder={dark?"🔍 Chercher…":"🔍 Chercher un chant dans la bibliothèque…"}
          autoComplete="off" autoCorrect="off"
          style={{width:"100%",boxSizing:"border-box",padding:"10px 34px 10px 12px",borderRadius:8,border:`1px solid ${bd}`,fontSize:16,outline:"none",
            background:dark?"rgba(255,255,255,.1)":"#fff",color:dark?"#fff":"#1e293b"}}/>
        {q&&<button onClick={()=>setQ("")} aria-label="Effacer la recherche" style={{position:"absolute",right:0,top:0,bottom:0,width:34,background:"transparent",border:"none",cursor:"pointer",fontSize:14,color:dark?"#fff":"#64748b"}}>✕</button>}
      </div>
      {active&&(
        <div style={{marginTop:6,borderRadius:8,border:`1px solid ${bd}`,maxHeight:dark?"none":320,overflowY:"auto",background:dark?"rgba(99,102,241,.15)":"#fff"}}>
          {results.length===0
            ?<div style={{padding:12,fontSize:12,color:dark?"rgba(255,255,255,.6)":"#64748b"}}>Aucun chant trouvé</div>
            :results.map(s=>(
              <div key={s.id} style={{display:"flex",flexWrap:"wrap",alignItems:"center",borderBottom:`1px solid ${bd}`}}>
              <button onClick={()=>{setQ("");onPick(s);}} style={{flex:"1 1 110px",minWidth:0,textAlign:"left",padding:"11px 12px",background:"transparent",border:"none",cursor:"pointer",color:dark?"#fff":"#1e293b",fontSize:dark?13:14,fontWeight:600}}>
                {s.title}
                <span style={{fontWeight:400,fontSize:11,opacity:.65,marginLeft:6}}>{s.key||""}</span>
              </button>
              {onShare&&!(sharedIds||[]).includes(s.id)&&<button onClick={()=>setAskKey(askKey===s.id?null:s.id)} style={{margin:dark?"0 8px 8px 12px":"0 10px 0 0",padding:"7px 10px",borderRadius:8,border:"none",background:"#6366f1",color:"#fff",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>+ Pour tous</button>}
              {askKey===s.id&&<div style={{flexBasis:"100%",padding:"0 12px 12px"}}>
                <div style={{fontSize:12,marginBottom:6,color:dark?"#fff":"#1e293b"}}>Dans quelle tonalité ?</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(42px,1fr))",gap:5}}>
                  {keysFor(s).map(k=><button key={k.idx} aria-label={`Ajouter pour tous en ${k.label}`} onClick={()=>{setQ("");setAskKey(null);onShare(s,k.value);}} style={{padding:"9px 0",borderRadius:7,border:"none",fontSize:12,fontWeight:700,cursor:"pointer",background:k.value===s.key?"#F59E0B":dark?"rgba(255,255,255,.18)":"#EEF2FF",color:k.value===s.key?"#1e1b4b":dark?"#fff":"#3730A3"}}>{k.label}</button>)}
                </div>
              </div>}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
