{
const hub=window.__HAKIMI_UNIVERSE_HUB__,key='orbital-context'
const el=n=>n?.nodeType===3?n.parentElement:n
const edit='[data-testid=agent-input-box],[contenteditable=true],input,textarea,select,[role=textbox],.monaco-editor,.cm-editor'
hub.registerModule('orbitalContext',{key:'featOrbitalContext',mount(ctx){
  let api,id=0
  const free=()=>{id++;hub.unloadChunkCss?.(key)}
  ctx.onCleanup(()=>{api?.destroy();free()})
  ctx.on('route:changed',free)
  ctx.listen(document,'contextmenu',e=>{
    if(api?.isOpen())return api.close()
    const t=el(e.target)
    if(e.defaultPrevented||e.shiftKey||!(t instanceof Element)||t.isContentEditable||!t.closest('[data-testid=conversation-view]')||
      t.closest(edit+',a[href],button,[role=button],aside,[data-testid=conversation-row-sidebar],[data-side-panel-focus-scope=true],[data-testid=side-question-panel],[role=dialog],[role=menu],[data-hu-owner],#hu-file-ctx-menu,#hu-orbital-ctx-menu,#agy-orbital-settings-view,#hu-model-picker,#hu-orbital-palette,#hu-wb-panel,img,video,audio,canvas,iframe'))return
    e.preventDefault();e.stopPropagation()
    const s=window.getSelection?.(),a=el(s?.anchorNode),i=++id,x=e.clientX,y=e.clientY
    const text=a&&!s.isCollapsed&&!a.isContentEditable&&!a.closest(edit)?String(s).slice(0,8000):''
    const open=ctx.guard(v=>{if(i===id)(api=v).openAt(x,y,{selectedText:text})})
    const r=hub.loadChunk(key,{hub,ctx,onClose:free},{fresh:true})
    r.then?r.then(open,()=>{}):open(r)
  },true)
}})
}
