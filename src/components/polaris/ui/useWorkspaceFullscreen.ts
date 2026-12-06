import { useEffect, useRef, useState } from 'react';

/** Request native fullscreen on the document so the shell and portalled menus stay visible. */
export function useWorkspaceFullscreen() {
  const owner=useRef<Element|null>(null);
  const [fullscreen,setFullscreen]=useState(false);
  useEffect(()=>{
    const sync=()=>{
      const active=owner.current!==null&&document.fullscreenElement===owner.current;
      if(!active)owner.current=null;
      setFullscreen(active);
    };
    document.addEventListener('fullscreenchange',sync);
    return ()=>{
      document.removeEventListener('fullscreenchange',sync);
      if(owner.current&&document.fullscreenElement===owner.current)void document.exitFullscreen().catch(()=>{});
      owner.current=null;
    };
  },[]);
  const toggle=async()=>{
    if(document.fullscreenElement){
      await document.exitFullscreen();
      return;
    }
    const shell=document.documentElement;
    if(!shell?.requestFullscreen)return;
    owner.current=shell;
    try { await shell.requestFullscreen(); }
    catch(error) {
      owner.current=null;
      throw error;
    }
  };
  return [fullscreen,toggle] as const;
}
