(() => {
  const $ = (id) => document.getElementById(id);
  const fileInput = $("fileInput"), referenceInput = $("referenceInput"), dropzone = $("dropzone"), list = $("layersList");
  const canvas = $("previewCanvas"), ctx = canvas.getContext("2d", {willReadFrequently:true});
  const state = { layers: [], view: "color", width: 0, height: 0, reference: null };
  const empty = document.querySelector(".canvas-empty");

  function setEnabled(on) {
    ["exportBtn","exportCompositeBtn","exportGuideBtn","showAllBtn"].forEach(id => $(id).disabled = !on);
  }
  function updateInfo() {
    $("layerCount").textContent = `${state.layers.length} LAYER${state.layers.length===1?"":"S"}`;
    $("canvasInfo").textContent = state.layers.length ? `${state.width} × ${state.height} PX  /  ${state.layers.length} LAYERS` : "NO ARTWORK LOADED";
    $("previewTitle").textContent = state.layers.length ? "Layer composition" : "Your artwork";
    setEnabled(state.layers.length > 0);
  }
  function loadImage(file) {
    return new Promise((resolve,reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Could not load ${file.name}`)); };
      img.src = url;
    });
  }
  async function addReference(file) {
    if (!file) return;
    if (!(file.type === "image/jpeg" || /\\.jpe?g$/i.test(file.name))) { alert("Please choose a JPG or JPEG reference image."); return; }
    try { state.reference = await loadImage(file); $("referenceStatus").textContent = "Added: " + file.name + " (reference only)"; render(); }
    catch (e) { alert(e.message); }
  }
  function averageColor(img) {
    const c = document.createElement("canvas"); c.width = Math.min(img.naturalWidth,256); c.height = Math.min(img.naturalHeight,256);
    const x = c.getContext("2d",{willReadFrequently:true}); x.drawImage(img,0,0,c.width,c.height);
    const d=x.getImageData(0,0,c.width,c.height).data; let r=0,g=0,b=0,n=0;
    for(let i=0;i<d.length;i+=4) if(d[i+3]>32){r+=d[i];g+=d[i+1];b+=d[i+2];n++;}
    return n ? `rgb(${Math.round(r/n)}, ${Math.round(g/n)}, ${Math.round(b/n)})` : "rgb(180,180,180)";
  }
  async function addFiles(files) {
    const pngs = [...files].filter(f => f.type==="image/png" || f.name.toLowerCase().endsWith(".png"));
    if(!pngs.length){ alert("Please upload PNG files."); return; }
    const loaded=[];
    for(const file of pngs){
      try {
        const img=await loadImage(file);
        if(!state.width){state.width=img.naturalWidth;state.height=img.naturalHeight;}
        if(img.naturalWidth!==state.width || img.naturalHeight!==state.height){
          alert(`${file.name} is ${img.naturalWidth}×${img.naturalHeight}. All layers must have the same canvas size (${state.width}×${state.height}) to stay aligned.`);
          continue;
        }
        loaded.push({id:crypto.randomUUID(),name:file.name.replace(/\.png$/i,""),img,color:averageColor(img),visible:true});
      } catch(e){alert(e.message);}
    }
    state.layers.push(...loaded);
    renderList(); render();
  }
  function renderList(){
    list.innerHTML="";
    if(!state.layers.length){list.innerHTML='<div class="empty-state">Your uploaded PNG layers will appear here.</div>';updateInfo();return;}
    state.layers.forEach((layer,i)=>{
      const row=document.createElement("div");row.className="layer-row"+(layer.visible?"":" hidden");
      const number=document.createElement("div");number.className="layer-number";number.textContent=i+1;
      const swatch=document.createElement("div");swatch.className="swatch";swatch.style.background=layer.color;
      const info=document.createElement("div");info.innerHTML=`<div class="layer-name" title="${escapeHtml(layer.name)}">${escapeHtml(layer.name)}</div><div class="layer-meta">LAYER ${String(i+1).padStart(2,"0")}</div>`;
      const eye=document.createElement("button");eye.className="eye-btn";eye.type="button";eye.title=layer.visible?"Hide layer":"Show layer";eye.textContent=layer.visible?"◉":"○";
      eye.addEventListener("click",()=>{layer.visible=!layer.visible;renderList();render();});
      row.append(number,swatch,info,eye);list.append(row);
    });
    updateInfo();
  }
  function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function prepareCanvas(){
    canvas.width=state.width;canvas.height=state.height;empty.style.display="none";canvas.style.display="block";
  }
  function compositeCanvas(){
    const c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d");
    if (state.reference) x.drawImage(state.reference,0,0,state.width,state.height);
    state.layers.forEach(layer=>{if(layer.visible)x.drawImage(layer.img,0,0,state.width,state.height);});
    return c;
  }
  function alphaMask(layer){
    const c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(layer.img,0,0,state.width,state.height);
    const d=x.getImageData(0,0,state.width,state.height).data, mask=new Uint8Array(state.width*state.height);
    for(let p=0;p<mask.length;p++)mask[p]=d[p*4+3]>24?1:0;
    return mask;
  }
  function findLabelPoint(mask){
    const w=state.width,h=state.height,n=w*h,seen=new Uint8Array(n),queue=new Int32Array(n);
    let best=[],bestSize=0;
    // Find largest connected opaque component; its centroid is a safer label location than the whole layer's bounding-box center.
    for(let p=0;p<n;p++){
      if(!mask[p]||seen[p])continue;
      let head=0,tail=0;queue[tail++]=p;seen[p]=1;let sx=0,sy=0;
      while(head<tail){
        const q=queue[head++],x=q%w,y=(q/w)|0;sx+=x;sy+=y;
        const neighbors=[q-1,q+1,q-w,q+w];
        for(const z of neighbors){
          if(z<0||z>=n)continue;
          const zx=z%w,zy=(z/w)|0;
          if(Math.abs(zx-x)+Math.abs(zy-y)!==1)continue;
          if(mask[z]&&!seen[z]){seen[z]=1;queue[tail++]=z;}
        }
      }
      if(tail>bestSize){bestSize=tail;best=[Math.round(sx/tail),Math.round(sy/tail)];}
    }
    if(!bestSize)return null;
    // If centroid fell outside due to a concave shape, choose the nearest opaque pixel.
    let idx=best[1]*w+best[0];
    if(!mask[idx]){
      let found=-1;
      for(let r=1;r<Math.max(w,h)&&found<0;r++){
        for(let y=Math.max(0,best[1]-r);y<=Math.min(h-1,best[1]+r)&&found<0;y++){
          for(let x=Math.max(0,best[0]-r);x<=Math.min(w-1,best[0]+r);x++){
            if(mask[y*w+x]){found=y*w+x;break;}
          }
        }
      }
      if(found>=0)best=[found%w,(found/w)|0];
    }
    return best;
  }
  function drawNumbered(){
    const out=document.createElement("canvas");out.width=state.width;out.height=state.height;const x=out.getContext("2d");
    x.fillStyle="#fff";x.fillRect(0,0,out.width,out.height);
    const masks=state.layers.map(alphaMask);
    // Draw the outline of each visible PNG's alpha silhouette.
    masks.forEach((mask,li)=>{
      if(!state.layers[li].visible)return;
      const image=x.createImageData(state.width,state.height),d=image.data,w=state.width,h=state.height;
      for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
        const p=y*w+xx;if(!mask[p])continue;
        const edge=xx===0||y===0||xx===w-1||y===h-1||!mask[p-1]||!mask[p+1]||!mask[p-w]||!mask[p+w];
        if(edge){const k=p*4;d[k]=25;d[k+1]=25;d[k+2]=23;d[k+3]=255;}
      }
      x.putImageData(image,0,0);
    });
    // Put exactly one number per uploaded PNG, even when that PNG contains disconnected islands.
    masks.forEach((mask,li)=>{
      const layer=state.layers[li];if(!layer.visible)return;
      const point=findLabelPoint(mask);if(!point)return;
      const num=String(li+1),font=Math.max(10,Math.min(30,Math.round(Math.min(state.width,state.height)/38)));
      x.font=`700 ${font}px Arial`;x.textAlign="center";x.textBaseline="middle";
      const px=point[0],py=point[1],tw=x.measureText(num).width;
      x.fillStyle="rgba(255,255,255,.92)";x.fillRect(px-tw/2-3,py-font/2-2,tw+6,font+4);
      x.fillStyle="#171713";x.fillText(num,px,py);
    });
    return out;
  }
  function render(){
    if(!state.layers.length){canvas.style.display="none";empty.style.display="flex";updateInfo();return;}
    prepareCanvas();ctx.clearRect(0,0,canvas.width,canvas.height);
    if(state.view==="color"){
      const c=compositeCanvas();ctx.drawImage(c,0,0);
    }else if(state.view==="numbered"){
      const c=drawNumbered();ctx.drawImage(c,0,0);
    }else{
      const c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d");
      x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
      if (state.reference) x.drawImage(state.reference,0,0,c.width,c.height);
      state.layers.forEach((l,i)=>{if(l.visible){x.globalAlpha=1;x.drawImage(l.img,0,0);}});
      ctx.drawImage(c,0,0);
    }
    updateInfo();
  }
  function downloadCanvas(c,filename){
    c.toBlob(blob=>{if(!blob){alert("Could not export this image.");return;}const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},"image/png");
  }
  function guideCanvas(){
    const pad=40,row=54,w=760,h=pad*2+state.layers.length*row;
    const c=document.createElement("canvas");c.width=w;c.height=Math.max(180,h);const x=c.getContext("2d");
    x.fillStyle="#fbfaf6";x.fillRect(0,0,w,c.height);x.fillStyle="#171713";x.font="bold 22px Arial";x.fillText("PAINT BY LAYER — COLOR GUIDE",pad,42);
    x.font="13px Arial";x.fillStyle="#77746b";x.fillText("ONE NUMBER = ONE ORIGINAL PNG LAYER",pad,66);
    state.layers.forEach((l,i)=>{
      const y=100+i*row;x.fillStyle=l.color;x.fillRect(pad,y,30,30);x.strokeStyle="#00000022";x.strokeRect(pad,y,30,30);
      x.fillStyle="#171713";x.font="bold 16px Arial";x.fillText(String(i+1),pad+48,y+20);
      x.font="14px Arial";x.fillText(l.name,pad+82,y+20);
    });
    return c;
  }
  $("exportBtn").addEventListener("click",()=>downloadCanvas(drawNumbered(),"paint-by-layer-numbered.png"));
  $("exportCompositeBtn").addEventListener("click",()=>downloadCanvas(compositeCanvas(),"paint-by-layer-color.png"));
  $("exportGuideBtn").addEventListener("click",()=>downloadCanvas(guideCanvas(),"paint-by-layer-color-guide.png"));
  $("showAllBtn").addEventListener("click",()=>{state.layers.forEach(l=>l.visible=true);renderList();render();});
  $("resetBtn").addEventListener("click",()=>{state.layers=[];state.width=0;state.height=0;state.reference=null;fileInput.value="";referenceInput.value="";$("referenceStatus").textContent="Not added. This image will not be numbered.";renderList();render();});
  fileInput.addEventListener("change",e=>addFiles(e.target.files));
  referenceInput.addEventListener("change",e=>addReference(e.target.files[0]));
  document.querySelectorAll(".view-btn").forEach(btn=>btn.addEventListener("click",()=>{
    state.view=btn.dataset.view;document.querySelectorAll(".view-btn").forEach(b=>b.classList.toggle("active",b===btn));render();
  }));
  ["dragenter","dragover"].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.add("drag");}));
  ["dragleave","drop"].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.remove("drag");}));
  dropzone.addEventListener("drop",e=>addFiles(e.dataTransfer.files));
  renderList();
})();