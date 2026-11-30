"use client";
import {createContext,useContext,useEffect,useState} from "react";
const Language=createContext(false);
export function useText(){ const english=useContext(Language); return (mn:string,en:string)=>english?en:mn; }
export function Preferences({children}:{children:React.ReactNode}){
  const [english,setEnglish]=useState(false),[dark,setDark]=useState(false);
  useEffect(()=>{setEnglish(localStorage.getItem("lease.language")==="en");setDark((localStorage.getItem("lease.theme")??(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"))==="dark");},[]);
  useEffect(()=>{document.documentElement.lang=english?"en":"mn";document.documentElement.dataset.theme=dark?"dark":"light"},[english,dark]);
  return <Language.Provider value={english}><nav aria-label={english?"Main navigation":"Үндсэн цэс"} className="flex flex-wrap items-center justify-center gap-5 p-3">
  <a href="/" className="inline-flex items-center gap-2 font-bold"><img src="/icon.svg" width="27" height="31" alt="" />Lease Lens</a>
  <a href="/check/new">{english?"Check a contract":"Гэрээ шалгах"}</a><a href="/me">{english?"My library":"Миний сан"}</a>
  <button onClick={()=>{localStorage.setItem("lease.language",english?"mn":"en");setEnglish(!english)}}>{english?"Монгол":"English"}</button>
  <button aria-pressed={dark} onClick={()=>{localStorage.setItem("lease.theme",dark?"light":"dark");setDark(!dark)}}>{english?(dark?"Light mode":"Dark mode"):(dark?"Цайвар горим":"Бараан горим")}</button></nav>{children}</Language.Provider>
}