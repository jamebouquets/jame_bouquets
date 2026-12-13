// Coalesce timer, focus and visibility events. No catch-up burst after a hidden tab.
export function visiblePoll(task:()=>Promise<unknown>,interval:number,immediate=true){
  let live=true,busy=false,last=immediate?-Infinity:Date.now();
  const run=async()=>{
    if(!live||busy||document.visibilityState!=='visible'||Date.now()-last<10000)return;
    busy=true;
    last=Date.now();
    try{await task();}catch{/* Keep the previous view until the next refresh. */}
    finally{busy=false;}
  };
  const timer=window.setInterval(run,interval);
  document.addEventListener('visibilitychange',run);
  window.addEventListener('focus',run);
  if(immediate)void run();
  return ()=>{
    if(!live)return;
    live=false;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange',run);
    window.removeEventListener('focus',run);
  };
}
