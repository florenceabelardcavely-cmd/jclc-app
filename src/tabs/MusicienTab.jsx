import React, { useState, useRef, useEffect } from "react";
import { CHURCHES } from "../config";
import { isMinorKey, keyChoices, keyIdx, keyName, keyShift } from "../lib/keys";
import { transposeLine } from "../lib/music";
import { addLiveSong, fetchProgItems, removeLiveSong, setLiveKey } from "../lib/livePrograms";
import { SongSearch } from "../components/SongSearch";

// ══════════════════════════════════════════════════
//  MUSICIEN TAB
// ══════════════════════════════════════════════════
export function MusicienTab({user,st,church}){
  const cid=church||user.church||"creil";
  const ch=CHURCHES[cid]||CHURCHES.creil;
  // Un programme reste affiché jusqu'à 7h le lendemain (veillées, Nuit de la Traversée…)
  const today=new Date(Date.now()-7*3600*1000);today.setHours(0,0,0,0);
  const upcomingProgs=st.programs.filter(p=>p.churchId===cid&&p.date&&new Date(p.date+"T00:00:00")>=today).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const allProgs=st.programs.filter(p=>p.churchId===cid&&p.date&&new Date(p.date+"T00:00:00")>=today).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const progs=upcomingProgs.length>0?upcomingProgs:allProgs;
  const [progIdx,setProgIdx]=useState(0);
  const activeProg=progs[progIdx]||null;
  const [songKeys,setSongKeys]=useState(()=>{try{return JSON.parse(localStorage.getItem("jclc_keys_"+user?.id)||"{}");}catch{return{};}});
  const [notation,setNotation]=useState("fr");
  const [view,setView]=useState(null); // {i,sid} : chant ouvert en plein écran
  const [fontSize,setFontSize]=useState(16);
  const [autoScroll,setAutoScroll]=useState(false);
  const [lineNotes,setLineNotes]=useState(()=>{try{return JSON.parse(localStorage.getItem("jclc_notes_"+user?.id)||"{}");}catch{return{};}});
  const [editingNote,setEditingNote]=useState(null); // {sid,si,li}
  const [noteInput,setNoteInput]=useState("");
  const [liveItems,setLiveItems]=useState({}); // { progId: chants relus en ligne }
  const [msg,setMsg]=useState("");
  const msgTimer=useRef();
  function say(t){setMsg(t);clearTimeout(msgTimer.current);msgTimer.current=setTimeout(()=>setMsg(""),3500);}
  function putItems(id,its){setLiveItems(l=>JSON.stringify(l[id])===JSON.stringify(its)?l:{...l,[id]:its});}
  const [extras,setExtras]=useState(()=>{try{return JSON.parse(localStorage.getItem("jclc_extras_"+user?.id)||"{}");}catch{return{};}});

  function getLineNoteKey(sid,si,li){return `${sid}_${si}_${li}`;}
  function getLineNote(sid,si,li){return lineNotes[getLineNoteKey(sid,si,li)]||"";}
  function saveLineNote(sid,si,li,txt){
    const key=getLineNoteKey(sid,si,li);
    const newNotes=txt.trim()?{...lineNotes,[key]:txt.trim()}:{...lineNotes};
    if(!txt.trim())delete newNotes[key];
    setLineNotes(newNotes);
    localStorage.setItem("jclc_notes_"+user?.id,JSON.stringify(newNotes));
    setEditingNote(null);
  }
  const scrollRef=useRef();
  const scrollTimer=useRef();
  // Clé de stockage scopée par programme + chant, pour que la tonalité choisie
  // pour un chant dans un programme ne "fuite" pas vers ce même chant dans un autre programme.
  // Quand la tonalité est changée pour tous (keyRev), les anciens choix personnels ne comptent plus.
  function skey(sid){
    const rev=progItems.find(it=>it.songId===sid)?.keyRev;
    return `${activeProg?.id||"noprog"}_${sid}${rev?"_"+rev:""}`;
  }
  function getKey(sid,srcKey,orig){
    const k=songKeys[skey(sid)]||orig;
    const i=keyIdx(k);
    return i<0?k:keyName(i,isMinorKey(srcKey),notation);
  }
  function saveKeys(fn){setSongKeys(k=>{const nk=fn({...k});try{localStorage.setItem("jclc_keys_"+user?.id,JSON.stringify(nk));}catch{}return nk;});}
  function pickKey(sid,srcKey,idx){saveKeys(k=>({...k,[skey(sid)]:keyName(idx,isMinorKey(srcKey))}));}
  function resetKey(sid){saveKeys(k=>{delete k[skey(sid)];return k;});}
  function changeKey(sid,srcKey,orig,delta){
    const sk=skey(sid);
    saveKeys(k=>{const i=keyIdx(k[sk]||orig);if(i>=0)k[sk]=keyName(i+delta,isMinorKey(srcKey));return k;});
  }
  function getSong(songId,title){return st.songs.find(s=>s.id===songId)||{title:title||"?",key:"Do",sections:[]};}
  useEffect(()=>{
    if(autoScroll&&scrollRef.current){scrollTimer.current=setInterval(()=>{if(scrollRef.current)scrollRef.current.scrollTop+=1;},50);}
    else{clearInterval(scrollTimer.current);}
    return()=>clearInterval(scrollTimer.current);
  },[autoScroll]);
  const progItems=activeProg?(liveItems[activeProg.id]||activeProg.items||activeProg.songs||[]):[];
  const itemsRef=useRef({id:null,items:[]});itemsRef.current={id:activeProg?.id,items:progItems};
  const songsRef=useRef([]);songsRef.current=st.songs;
  // Chants ajoutés à la volée depuis la bibliothèque : propres à cet appareil,
  // ils ne sont pas enregistrés dans le programme.
  const extraKey=activeProg?.id||"noprog";
  const extraItems=(extras[extraKey]||[]).filter(id=>st.songs.some(s=>s.id===id)&&!progItems.some(it=>it.songId===id)).map(id=>({songId:id,extra:true}));
  const items=[...progItems,...extraItems];
  const itemId=it=>it?.songId||it?.id;
  // Si quelqu'un ajoute ou retire un chant pendant qu'on joue, on reste sur le chant ouvert
  const viewIdx=(()=>{
    if(!view)return null;
    if(!view.sid||itemId(items[view.i])===view.sid)return view.i;
    const f=items.findIndex(it=>itemId(it)===view.sid);
    return f!==-1?f:items.length?Math.min(view.i,items.length-1):null;
  })();
  function setViewIdx(v){const i=typeof v==="function"?v(viewIdx):v;setView(i===null?null:{i,sid:itemId(items[i])});}
  const firstAdded=items.findIndex(it=>it.live||it.extra);
  const canShareHere=!!activeProg&&(user?.role==="admin"||user?.role==="pasteur"||user?.canEditProg===true);
  async function shareSong(song,key){
    const id=activeProg.id;
    const its=await addLiveSong(id,{...song,key:key||song.key});
    if(!its){say("⚠️ Pas enregistré : vérifiez la connexion et réessayez");return;}
    putItems(id,its);
    setView({i:its.findIndex(it=>it.songId===song.id),sid:song.id});
    if(scrollRef.current)scrollRef.current.scrollTop=0;
    say(`🎵 « ${song.title} » ajouté pour tous`);
  }
  async function shareKey(songId,key){
    const id=activeProg.id;
    const its=await setLiveKey(id,songId,key);
    if(!its){say("⚠️ Pas enregistré : vérifiez la connexion et réessayez");return;}
    putItems(id,its);
    say(`🎵 Tonalité ${key} pour tous`);
  }
  // Bouton réservé aux habilités : partager la tonalité affichée (ou le chant, s'il n'est ouvert que pour soi)
  function shareKeyBtn(item,srcKey,origKey,dispKey){
    if(!canShareHere||!item.songId)return null;
    const key=keyName(keyIdx(dispKey),isMinorKey(srcKey));
    if(!item.extra&&keyShift(origKey,dispKey)===0)return null;
    return <button onClick={()=>item.extra?shareSong(getSong(item.songId),key):shareKey(item.songId,key)} style={{padding:"6px 12px",borderRadius:8,border:"none",background:"#F59E0B",color:"#1e1b4b",fontSize:12,fontWeight:800,cursor:"pointer",whiteSpace:"nowrap"}}>{item.extra?`+ Pour tous en ${dispKey}`:`${dispKey} pour tous`}</button>;
  }
  async function unshareSong(songId){
    const id=activeProg.id;
    const its=await removeLiveSong(id,songId);
    if(!its){say("⚠️ Pas enregistré : vérifiez la connexion et réessayez");return;}
    putItems(id,its);
    say("Chant retiré pour tous");
  }
  const msgBox=msg?<div role="status" style={{position:"fixed",bottom:88,right:16,left:16,margin:"0 auto",maxWidth:360,textAlign:"center",background:"#2D2B6B",color:"#fff",padding:"12px 18px",borderRadius:14,fontSize:13,fontWeight:600,zIndex:10000,boxShadow:"0 8px 32px rgba(0,0,0,.4)"}}>{msg}</div>:null;
  const searchProps={songs:st.songs,onPick:openFromLibrary,onShare:canShareHere?shareSong:undefined,sharedIds:progItems.map(itemId),keysFor:s=>keyChoices(s.key,notation)};
  function saveExtras(ids){
    const n={...extras,[extraKey]:ids};
    if(!ids.length)delete n[extraKey];
    setExtras(n);
    try{localStorage.setItem("jclc_extras_"+user?.id,JSON.stringify(n));}catch{}
  }
  function openFromLibrary(song){
    const found=items.findIndex(it=>(it.songId||it.id)===song.id);
    if(found===-1)saveExtras([...extraItems.map(it=>it.songId),song.id]);
    setView({i:found===-1?items.length:found,sid:song.id});
    if(scrollRef.current)scrollRef.current.scrollTop=0;
  }
  function removeExtra(idx){
    const id=items[idx].songId;
    if(items[idx].live){
      if(window.confirm("Retirer ce chant pour tout le monde ?"))unshareSong(id);
      return;
    }
    saveExtras(extraItems.map(it=>it.songId).filter(x=>x!==id));
  }
  // Pendant le culte : on vérifie toutes les 8 secondes si un chant a été ajouté
  useEffect(()=>{
    const id=activeProg?.id;
    if(!id)return;
    let stop=false;
    const check=async()=>{
      if(document.visibilityState!=="visible")return;
      const its=await fetchProgItems(id);
      if(!its||stop)return;
      const before=itemsRef.current;
      const changed=before.id===id&&its.find(it=>it.keyRev&&before.items.some(b=>b.songId===it.songId&&(b.keyRev||0)<it.keyRev));
      putItems(id,its);
      if(changed)say(`🎵 « ${songsRef.current.find(s=>s.id===changed.songId)?.title||"Chant"} » : tonalité ${changed.key} pour tous`);
    };
    check();
    const t=setInterval(check,8000);
    return()=>{stop=true;clearInterval(t);};
  },[activeProg?.id]);
  if(viewIdx!==null){
    const item=items[viewIdx];
    if(!item){setViewIdx(null);return null;}
    const sid=item.songId||item.id||("item-"+viewIdx);
    const songData=getSong(sid,item.title||item.songTitle);
    const srcKey=songData.key||"Do"; // tonalité dans laquelle les accords sont écrits (bibliothèque)
    const origKey=item.key||srcKey;   // tonalité choisie dans le programme
    const dispKey=getKey(sid,srcKey,origKey);
    const st_=keyShift(srcKey,dispKey);
    return(
      <div style={{position:"fixed",inset:0,background:"#0f172a",color:"#f1f5f9",zIndex:9999,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        {msgBox}
        {/* Barre du haut */}
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",background:"rgba(0,0,0,.6)",borderBottom:"1px solid rgba(255,255,255,.1)",flexShrink:0,flexWrap:"wrap"}}>
          <button className="btn btn-g btn-sm" onClick={()=>setViewIdx(null)}>← Liste</button>
          <div style={{flex:"1 1 130px",textAlign:"center",minWidth:0}}>
            <div style={{fontWeight:700,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{songData.title||item.title}</div>
            <div style={{fontSize:10,opacity:.5,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>Ton. {dispKey} · {item.extra?"Bibliothèque":activeProg?.title}</div>
          </div>
          <button className="btn btn-g btn-xs" onClick={()=>changeKey(sid,srcKey,origKey,-1)}>−1</button>
          <div style={{display:"flex",gap:2,flexWrap:"wrap"}}>
            {keyChoices(srcKey,notation).map(({idx:n,label})=><button key={n} onClick={()=>pickKey(sid,srcKey,n)} style={{padding:"2px 5px",borderRadius:4,fontSize:10,fontWeight:700,background:dispKey===label?"#6366f1":"rgba(255,255,255,.1)",color:"#fff",border:"none",cursor:"pointer"}}>{label}</button>)}
          </div>
          <button className="btn btn-g btn-xs" onClick={()=>changeKey(sid,srcKey,origKey,+1)}>+1</button>
          <button className={`btn btn-xs ${notation==="fr"?"btn-p":"btn-g"}`} onClick={()=>setNotation("fr")}>Do</button>
          <button className={`btn btn-xs ${notation==="en"?"btn-p":"btn-g"}`} onClick={()=>setNotation("en")}>C</button>
          <button className="btn btn-g btn-xs" onClick={()=>setFontSize(f=>Math.max(12,f-2))}>A−</button>
          <button className="btn btn-g btn-xs" onClick={()=>setFontSize(f=>Math.min(32,f+2))}>A+</button>
          <button className={`btn btn-xs ${autoScroll?"btn-p":"btn-g"}`} onClick={()=>setAutoScroll(a=>!a)}>⏬</button>
          {shareKeyBtn(item,srcKey,origKey,dispKey)}
        </div>
        {/* Corps : liste gauche + chant droite */}
        <div style={{flex:1,display:"flex",overflow:"hidden"}}>
          {/* Liste chants - colonne gauche */}
          <div style={{width:180,flexShrink:0,borderRight:"1px solid rgba(255,255,255,.1)",overflowY:"auto",background:"rgba(0,0,0,.3)"}}>
            <div style={{padding:8}}><SongSearch {...searchProps} dark/></div>
            <div style={{padding:"8px 0",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.3)",textTransform:"uppercase",letterSpacing:1,textAlign:"center"}}>Programme</div>
            {items.map((it,i)=>{
              const sd=getSong(it.songId||it.id,it.title||it.songTitle);
              return(<React.Fragment key={i}>
              {i===firstAdded&&<div style={{padding:"14px 0 8px",fontSize:10,fontWeight:700,color:"#FCD34D",textTransform:"uppercase",letterSpacing:1,textAlign:"center"}}>Chants ajoutés</div>}
              <div style={{display:"flex"}}><button onClick={()=>{setViewIdx(i);if(scrollRef.current)scrollRef.current.scrollTop=0;}} style={{
                flex:1,minWidth:0,padding:"10px 12px",
                background:i===viewIdx?"#6366f1":"transparent",
                color:i===viewIdx?"#fff":"rgba(255,255,255,.6)",
                border:"none",borderBottom:"1px solid rgba(255,255,255,.05)",
                cursor:"pointer",fontSize:12,fontWeight:i===viewIdx?700:400,
                textAlign:"left",display:"block",
                overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"
              }}>{i+1}. {sd.title||it.title||"?"}</button>
              {(it.extra||(it.live&&canShareHere))&&<button onClick={()=>removeExtra(i)} aria-label="Retirer ce chant" style={{width:34,flexShrink:0,background:"transparent",border:"none",color:"rgba(255,255,255,.6)",cursor:"pointer",fontSize:13}}>✕</button>}
              </div></React.Fragment>);
            })}
          </div>
          {/* Chant - colonne droite */}
          <div ref={scrollRef} style={{flex:1,overflow:"auto",padding:"20px 28px"}}>
            {(songData.sections&&songData.sections.length>0)?(
              <div style={{display:"flex",flexDirection:"column",gap:20}}>
                {songData.sections.map((sec,si)=>(
                  <div key={si} style={{width:"100%"}}>
                    <div style={{fontSize:fontSize*0.75,fontWeight:700,fontStyle:"italic",opacity:.5,marginBottom:6,textTransform:"uppercase",letterSpacing:1,color:"#94a3b8"}}>{sec.label}</div>
                    {(sec.lines||[]).map((line,li)=>{
                      const note=getLineNote(sid,si,li);
                      const isEditing=editingNote?.sid===sid&&editingNote?.si===si&&editingNote?.li===li;
                      return(
                        <div key={li} style={{display:"flex",alignItems:"center",gap:8}}>
                          <div style={{flex:1}}>
                            {line.k==="chord"
                              ?<div style={{color:"#f87171",fontFamily:"monospace",fontWeight:700,fontSize:fontSize*0.9,whiteSpace:"pre",lineHeight:1.3}}>{transposeLine(line.t,st_,notation==="en"?"en":undefined)}</div>
                              :<div style={{fontSize,whiteSpace:"pre",lineHeight:1.8,color:"#f1f5f9"}}>{line.t}</div>
                            }
                          </div>
                          {isEditing?(
                            <div style={{display:"flex",gap:4,alignItems:"center",flexShrink:0}}>
                              <input autoFocus value={noteInput} onChange={e=>setNoteInput(e.target.value)}
                                onKeyDown={e=>{if(e.key==="Enter")saveLineNote(sid,si,li,noteInput);if(e.key==="Escape")setEditingNote(null);}}
                                style={{background:"rgba(255,255,255,.1)",border:"1px solid rgba(255,255,255,.3)",borderRadius:6,padding:"2px 8px",color:"#fff",fontSize:11,width:130,outline:"none"}}
                                placeholder="Ma note..."/>
                              <button onClick={()=>saveLineNote(sid,si,li,noteInput)} style={{background:"#6366f1",border:"none",borderRadius:4,color:"#fff",padding:"2px 6px",cursor:"pointer",fontSize:11}}>✓</button>
                              <button onClick={()=>setEditingNote(null)} style={{background:"rgba(255,255,255,.1)",border:"none",borderRadius:4,color:"#fff",padding:"2px 6px",cursor:"pointer",fontSize:11}}>✕</button>
                            </div>
                          ):(
                            <div style={{flexShrink:0,display:"flex",alignItems:"center",gap:4}}>
                              {note&&<span style={{fontSize:11,color:"#FCD34D",fontStyle:"italic",background:"rgba(252,211,77,.1)",borderRadius:6,padding:"1px 8px",border:"1px solid rgba(252,211,77,.2)"}}>{note}</span>}
                              <button onClick={()=>{setEditingNote({sid,si,li});setNoteInput(note||"");}} style={{background:"transparent",border:"none",color:note?"#FCD34D":"rgba(255,255,255,.15)",cursor:"pointer",fontSize:12,padding:"0 2px"}} title="Annoter">✏️</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ):(
              <div style={{fontSize,color:"#94a3b8",fontStyle:"italic",textAlign:"center",marginTop:40}}>Aucune partition disponible.</div>
            )}
            {/* Navigation bas */}
            <div style={{display:"flex",gap:10,justifyContent:"center",marginTop:30,paddingTop:20,borderTop:"1px solid rgba(255,255,255,.1)"}}>
              <button className="btn btn-g" disabled={viewIdx===0} onClick={()=>{setViewIdx(v=>v-1);if(scrollRef.current)scrollRef.current.scrollTop=0;}}>◀ Précédent</button>
              <span style={{color:"rgba(255,255,255,.4)",fontSize:12,alignSelf:"center"}}>{viewIdx+1} / {items.length}</span>
              <button className="btn btn-g" disabled={viewIdx===items.length-1} onClick={()=>{setViewIdx(v=>v+1);if(scrollRef.current)scrollRef.current.scrollTop=0;}}>Suivant ▶</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if(!activeProg&&progs.length===0) return(
    <div>
      <div className="ph"><div><div className="pt">🎸 Vue Musicien</div><div className="ps">{ch.fullName}</div></div></div>
      <div className="card"><div className="empty"><div className="empty-icon">📋</div><div>Aucun programme à venir</div><div style={{fontSize:12,color:"var(--txt2)",marginTop:8}}>L'admin doit créer un programme.</div></div></div>
      <div style={{margin:"16px"}}><SongSearch {...searchProps}/></div>
    </div>
  );

  return(
    <div>
      {msgBox}
      <div className="ph"><div><div className="pt">🎸 Vue Musicien</div><div className="ps">{ch.fullName} · Mode OnSong</div></div></div>
      {progs.length>1&&(
        <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap",padding:"0 16px"}}>
          {progs.map((p,i)=>(
            <button key={p.id||i} className={`btn btn-sm ${i===progIdx?"btn-p":"btn-g"}`} onClick={()=>{setProgIdx(i);setViewIdx(null);}}>
              {p.date?new Date(p.date+"T00:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"}):"—"}{p.title&&` · ${p.title}`}
            </button>
          ))}
        </div>
      )}
      {activeProg&&(
        <>
          <div className="card" style={{background:`linear-gradient(135deg,${ch.bg},white)`,border:`2px solid ${ch.color}`,margin:"0 16px 16px",display:"flex",alignItems:"center",gap:12}}>
            <div style={{flex:1}}>
              <div style={{fontWeight:800,fontSize:18,color:ch.color}}>{activeProg.title||"Programme"}</div>
              <div style={{fontSize:13,color:"var(--txt2)",marginTop:4}}>{activeProg.date&&new Date(activeProg.date+"T00:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} · {progItems.length} chant(s)</div>
            </div>
            <button className="btn btn-p" onClick={()=>setViewIdx(0)}>▶ Démarrer</button>
          </div>
          <div style={{display:"flex",justifyContent:"center",gap:8,marginBottom:12,padding:"0 16px"}}>
            <button className={`btn btn-xs ${notation==="fr"?"btn-p":"btn-g"}`} onClick={()=>setNotation("fr")}>Do Ré Mi</button>
            <button className={`btn btn-xs ${notation==="en"?"btn-p":"btn-g"}`} onClick={()=>setNotation("en")}>C D E</button>
          </div>
          <div style={{margin:"0 16px 16px"}}><SongSearch {...searchProps}/></div>
          {items.map((item,idx)=>{
            const sid=item.songId||item.id||("item-"+idx);
            const songData=getSong(sid,item.title||item.songTitle);
            const srcKey=songData.key||"Do"; // tonalité dans laquelle les accords sont écrits (bibliothèque)
            const origKey=item.key||srcKey;   // tonalité choisie dans le programme
            const dispKey=getKey(sid,srcKey,origKey);
            const st_=keyShift(srcKey,dispKey);
            const semitones=(st_+12)%12;
            const hasSections=songData.sections&&songData.sections.length>0;
            return(
              <div key={sid} className="card" style={{margin:"0 16px 12px",borderLeft:`4px solid ${ch.color}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                  <div style={{flex:1}}>
                    <div style={{fontWeight:700,fontSize:15}}>{idx+1}. {item.title||item.songTitle||songData.title}</div>
                    <div style={{fontSize:12,color:"var(--txt2)",marginTop:2,display:"flex",gap:6,flexWrap:"wrap"}}>
                      {songData.categorie&&<span style={{background:"var(--sur2)",borderRadius:4,padding:"1px 6px"}}>{songData.categorie}</span>}
                      {songData.tempo&&<span>♩ {songData.tempo} BPM</span>}
                      {hasSections&&<span style={{color:"var(--ind)",fontSize:11}}>✓ Partition</span>}
                      {(item.extra||item.live)&&<span style={{background:"#FEF3C7",color:"#92400E",borderRadius:4,padding:"1px 6px"}}>{item.live?"Ajouté pour tous":"Ajouté pour moi"}</span>}
                      {(item.extra||(item.live&&canShareHere))&&<button className="btn btn-g btn-xs" onClick={()=>removeExtra(idx)}>✕ Retirer</button>}
                    </div>
                  </div>
                  <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4}}>
                    <div style={{fontWeight:800,fontSize:22,color:ch.color}}>{dispKey}</div>
                    {semitones!==0&&<div style={{fontSize:10,color:"var(--txt2)"}}>{semitones>6?semitones-12:semitones>0?"+"+semitones:semitones}st</div>}
                    <button className="btn btn-p btn-xs" onClick={()=>setViewIdx(idx)}>▶ Voir</button>
                  </div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:3,flexWrap:"wrap",marginBottom:hasSections?8:0}}>
                  <button className="btn btn-g btn-xs" onClick={()=>changeKey(sid,srcKey,origKey,-1)}>−1</button>
                  {keyChoices(srcKey,notation).map(({idx:n,label})=><button key={n} onClick={()=>pickKey(sid,srcKey,n)} className={`kbtn${dispKey===label?" on":""}`} style={{padding:"2px 6px",fontSize:10}}>{label}</button>)}
                  <button className="btn btn-g btn-xs" onClick={()=>changeKey(sid,srcKey,origKey,+1)}>+1</button>
                  {keyShift(origKey,dispKey)!==0&&<button className="btn btn-g btn-xs" onClick={()=>resetKey(sid)}>↺ {keyName(keyIdx(origKey),isMinorKey(srcKey),notation)}</button>}
                  {shareKeyBtn(item,srcKey,origKey,dispKey)}
                </div>
                {hasSections&&(
                  <details>
                    <summary style={{fontSize:12,color:"var(--ind)",cursor:"pointer",userSelect:"none",padding:"4px 0"}}>Voir la partition</summary>
                    <div style={{marginTop:8,padding:10,background:"var(--sur2)",borderRadius:8,maxHeight:250,overflowY:"auto"}}>
                      {songData.sections.map((sec,si)=>(
                        <div key={si} style={{marginBottom:12}}>
                          <div className="cs-s">{sec.label}</div>
                          {(sec.lines||[]).map((line,li)=>(
                            line.k==="chord"
                              ?<div key={li} className="cs-c" style={{fontFamily:"monospace",fontWeight:700,whiteSpace:"pre",fontSize:12}}>{transposeLine(line.t,st_,notation==="en"?"en":undefined)}</div>
                              :<div key={li} className="cs-l" style={{whiteSpace:"pre",fontSize:13,lineHeight:1.7}}>{line.t}</div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            );
          })}
          <div style={{display:"flex",justifyContent:"center",marginBottom:24}}>
            <button className="btn btn-p" onClick={()=>setViewIdx(0)}>▶ Mode présentation plein écran</button>
          </div>
        </>
      )}
    </div>
  );
}
