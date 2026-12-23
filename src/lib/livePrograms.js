import { normalizeItems } from "./music";
import { SB_URL, sbH } from "./supabase";

// ══════════════════════════════════════════════════
//  CHANTS AJOUTÉS PENDANT LE CULTE (onglet Musicien) : visibles par tout le monde
// ══════════════════════════════════════════════════
async function readProgram(id){
  try{
    const r=await fetch(`${SB_URL}/rest/v1/programs?id=eq.${encodeURIComponent(id)}&select=*`,{headers:sbH});
    return r.ok?(await r.json())[0]||null:null;
  }catch{return null;}
}

function readItems(row){
  let it=row.items||[];
  if(typeof it==="string"){try{it=JSON.parse(it);}catch{it=[];}}
  return normalizeItems(it);
}

// Chants du programme en ligne (null si le réseau est coupé)
export async function fetchProgItems(id){
  const row=await readProgram(id);
  return row?readItems(row):null;
}

// Relit toujours le programme avant d'écrire, pour ne pas écraser l'ajout de quelqu'un d'autre.
// Renvoie la nouvelle liste, ou null si l'enregistrement a échoué.
async function changeItems(id,fn){
  const row=await readProgram(id);
  if(!row)return null;
  const items=fn(readItems(row));
  try{
    const r=await fetch(`${SB_URL}/rest/v1/programs`,{
      method:"POST",
      headers:{...sbH,Prefer:"resolution=merge-duplicates"},
      body:JSON.stringify([{id:row.id,title:row.title||"",church:row.church,date:row.date||"",pages:row.pages||1,items,notes:row.notes||"",status:row.status||"draft"}]),
    });
    return r.ok?items:null;
  }catch{return null;}
}

export const addLiveSong=(id,song)=>changeItems(id,its=>its.some(it=>it.songId===song.id)?its:[...its,{songId:song.id,key:song.key,categorie:song.categorie||"",notesProg:"",live:true}]);

// Change la tonalité d'un chant pour tout le monde. keyRev fait oublier les choix personnels
// faits avant, pour que toute l'équipe joue dans la même tonalité.
export const setLiveKey=(id,songId,key)=>changeItems(id,its=>its.map(it=>it.songId===songId?{...it,key,keyRev:Date.now()}:it));

export const removeLiveSong=(id,songId)=>changeItems(id,its=>its.filter(it=>!(it.live&&it.songId===songId)));
