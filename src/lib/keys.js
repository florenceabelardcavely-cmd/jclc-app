import { EN_MIN_ROOTS, EN_NOTES, FR_MIN_ROOTS, FR_NOTES, noteToIdx } from "./music";

// ══ Tonalités : position 0-11 (Do=0 … Si=11), en majeur comme en mineur ══
export const isMinorKey=k=>/m$/.test(k||"");
export const keyIdx=k=>noteToIdx(k||"")?.idx??-1;
export function keyName(idx,minor,lang="fr"){
  const i=(idx+12)%12;
  return minor?(lang==="en"?EN_MIN_ROOTS:FR_MIN_ROOTS)[i]+"m":(lang==="en"?EN_NOTES:FR_NOTES)[i];
}
// Les 12 tonalités possibles pour un chant (toutes mineures si le chant est en mineur)
export const keyChoices=(srcKey,lang="fr")=>FR_NOTES.map((_,idx)=>({idx,label:keyName(idx,isMinorKey(srcKey),lang),value:keyName(idx,isMinorKey(srcKey))}));
// Nombre de demi-tons (le plus court) entre deux tonalités
export function keyShift(from,to){
  const a=keyIdx(from),b=keyIdx(to);
  if(a<0||b<0)return 0;
  const d=(b-a+12)%12;
  return d>6?d-12:d;
}
