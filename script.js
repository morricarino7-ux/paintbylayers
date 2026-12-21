(() => {
  const $ = id => document.getElementById(id);
  const state = {layers:[],view:"color",width:0,height:0,reference:null};
  const canvas=$("previewCanvas"),ctx=canvas.getContext("2d",{willReadFrequently:true}),list=$("layersList"),empty=document.querySelector("#manualWorkspace .canvas-empty");
  const auto={image:null,sourceName:"artwork",width:0,height:0,inks:[],baseColor:"#ffffff",view:"composite",stage:"quantized",processed:false,facets:null};
  const autoCanvas=$("autoCanvas"),autoCtx=autoCanvas.getContext("2d",{willReadFrequently:true});
  function setManualEnabled(on){["exportBtn","exportCompositeBtn","exportGuideBtn","showAllBtn","exportManualSvgBtn"].forEach(id=>$(id).disabled=!on);}
  function updateInfo(){$("layerCount").textContent=state.layers.length+" LAYER"+(state.layers.length===1?"":"S");$("canvasInfo").textContent=state.layers.length?state.width+" × "+state.height+" PX / "+state.layers.length+" LAYERS":"NO ARTWORK LOADED";$("previewTitle").textContent=state.layers.length?"Layer composition":"Your artwork";setManualEnabled(state.layers.length>0);}
  function loadImage(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not load "+file.name))};img.src=url})}
  function averageColor(img){const c=document.createElement("canvas");c.width=Math.min(img.naturalWidth,256);c.height=Math.min(img.naturalHeight,256);const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>32){r+=d[i];g+=d[i+1];b+=d[i+2];n++}return n?"rgb("+Math.round(r/n)+","+Math.round(g/n)+","+Math.round(b/n)+")":"rgb(180,180,180)"}
  async function addReference(file){if(!file)return;if(!(file.type==="image/jpeg"||/\.jpe?g$/i.test(file.name))){alert("Please choose a JPG or JPEG reference image.");return}try{state.reference=await loadImage(file);$("referenceStatus").textContent="Added: "+file.name+" (reference only)";renderManual()}catch(e){alert(e.message)}}
  async function addFiles(files){const pngs=[...files].filter(f=>f.type==="image/png"||f.name.toLowerCase().endsWith(".png"));if(!pngs.length){alert("Please upload PNG files.");return}const loaded=[];for(const file of pngs){try{const img=await loadImage(file);if(!state.width){state.width=img.naturalWidth;state.height=img.naturalHeight}if(img.naturalWidth!==state.width||img.naturalHeight!==state.height){alert(file.name+" has a different canvas size. All PNG layers must match ("+state.width+"×"+state.height+").");continue}loaded.push({id:crypto.randomUUID(),name:file.name.replace(/\.png$/i,""),img,color:averageColor(img),visible:true})}catch(e){alert(e.message)}}state.layers.push(...loaded);renderList();renderManual()}
  function renderList(){list.innerHTML="";if(!state.layers.length){list.innerHTML='<div class="empty-state">Your uploaded PNG layers will appear here.</div>';updateInfo();return}state.layers.forEach((l,i)=>{const row=document.createElement("div");row.className="layer-row"+(l.visible?"":" hidden");const num=document.createElement("div");num.className="layer-number";num.textContent=i+1;const sw=document.createElement("div");sw.className="swatch";sw.style.background=l.color;const info=document.createElement("div");const name=document.createElement("div");name.className="layer-name";name.textContent=l.name;const meta=document.createElement("div");meta.className="layer-meta";meta.textContent="LAYER "+String(i+1).padStart(2,"0");info.append(name,meta);const eye=document.createElement("button");eye.className="eye-btn";eye.type="button";eye.textContent=l.visible?"◉":"○";eye.addEventListener("click",()=>{l.visible=!l.visible;renderList();renderManual()});row.append(num,sw,info,eye);list.append(row)});updateInfo()}
  function prepareManual(){canvas.width=state.width;canvas.height=state.height;empty.style.display="none";canvas.style.display="block"}
  function compositeManual(){const c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d");if(state.reference)x.drawImage(state.reference,0,0,state.width,state.height);state.layers.forEach(l=>{if(l.visible)x.drawImage(l.img,0,0,state.width,state.height)});return c}
  function alphaMask(layer){const c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(layer.img,0,0,state.width,state.height);const d=x.getImageData(0,0,state.width,state.height).data,m=new Uint8Array(state.width*state.height);for(let p=0;p<m.length;p++)m[p]=d[p*4+3]>24?1:0;return m}
  function labelPoint(mask){const w=state.width,h=state.height,n=w*h,seen=new Uint8Array(n),q=new Int32Array(n);let best=null,bestN=0;for(let p=0;p<n;p++){if(!mask[p]||seen[p])continue;let a=0,b=0;q[b++]=p;seen[p]=1;let sx=0,sy=0;while(a<b){const z=q[a++],x=z%w,y=(z/w)|0;sx+=x;sy+=y;for(const v of [z-1,z+1,z-w,z+w]){if(v<0||v>=n)continue;const vx=v%w,vy=(v/w)|0;if(Math.abs(vx-x)+Math.abs(vy-y)!==1)continue;if(mask[v]&&!seen[v]){seen[v]=1;q[b++]=v}}}if(b>bestN){bestN=b;best=[Math.round(sx/b),Math.round(sy/b)]}}if(!best)return null;let idx=best[1]*w+best[0];if(!mask[idx]){for(let r=1;r<Math.max(w,h);r++){let found=-1;for(let y=Math.max(0,best[1]-r);y<=Math.min(h-1,best[1]+r)&&found<0;y++)for(let x=Math.max(0,best[0]-r);x<=Math.min(w-1,best[0]+r);x++)if(mask[y*w+x]){found=y*w+x;break}if(found>=0){best=[found%w,(found/w)|0];break}}}return best}
  function numberedManual(){const out=document.createElement("canvas");out.width=state.width;out.height=state.height;const x=out.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,out.width,out.height);const masks=state.layers.map(alphaMask);masks.forEach((m,i)=>{if(!state.layers[i].visible)return;const im=x.createImageData(state.width,state.height),d=im.data,w=state.width,h=state.height;for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const p=y*w+xx;if(m[p]&&(xx===0||y===0||xx===w-1||y===h-1||!m[p-1]||!m[p+1]||!m[p-w]||!m[p+w])){const k=p*4;d[k]=25;d[k+1]=25;d[k+2]=23;d[k+3]=255}}x.putImageData(im,0,0)});masks.forEach((m,i)=>{if(!state.layers[i].visible)return;const p=labelPoint(m);if(!p)return;const n=String(i+1),f=Math.max(10,Math.min(30,Math.round(Math.min(state.width,state.height)/38)));x.font="700 "+f+"px Arial";x.textAlign="center";x.textBaseline="middle";const tw=x.measureText(n).width;x.fillStyle="rgba(255,255,255,.92)";x.fillRect(p[0]-tw/2-3,p[1]-f/2-2,tw+6,f+4);x.fillStyle="#171713";x.fillText(n,p[0],p[1])});return out}
  function renderManual(){if(!state.layers.length){canvas.style.display="none";empty.style.display="flex";updateInfo();return}prepareManual();ctx.clearRect(0,0,canvas.width,canvas.height);let c;if(state.view==="color")c=compositeManual();else if(state.view==="numbered")c=numberedManual();else{c=document.createElement("canvas");c.width=state.width;c.height=state.height;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);if(state.reference)x.drawImage(state.reference,0,0,c.width,c.height);state.layers.forEach(l=>{if(l.visible)x.drawImage(l.img,0,0)})}ctx.drawImage(c,0,0);updateInfo()}
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200)}
  function downloadCanvas(c,name){c.toBlob(b=>{if(b)downloadBlob(b,name);else alert("Could not export this image.")},"image/png")}
  function guideCanvas(){const pad=40,row=54,w=760,h=pad*2+state.layers.length*row,c=document.createElement("canvas");c.width=w;c.height=Math.max(180,h);const x=c.getContext("2d");x.fillStyle="#fbfaf6";x.fillRect(0,0,w,c.height);x.fillStyle="#171713";x.font="bold 22px Arial";x.fillText("PAINT BY LAYER — COLOR GUIDE",pad,42);x.font="13px Arial";x.fillStyle="#77746b";x.fillText("ONE NUMBER = ONE ORIGINAL PNG LAYER",pad,66);state.layers.forEach((l,i)=>{const y=100+i*row;x.fillStyle=l.color;x.fillRect(pad,y,30,30);x.strokeStyle="#0002";x.strokeRect(pad,y,30,30);x.fillStyle="#171713";x.font="bold 16px Arial";x.fillText(String(i+1),pad+48,y+20);x.font="14px Arial";x.fillText(l.name,pad+82,y+20)});return c}

  // Trace binary pixel masks into closed SVG paths. Coordinates follow the original pixel grid.
  function traceMask(mask,w,h){const edges=new Map(),key=(x,y)=>x+","+y,add=(x1,y1,x2,y2)=>{const k=key(x1,y1);if(!edges.has(k))edges.set(k,[]);edges.get(k).push([x2,y2])};for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x;if(!mask[p])continue;if(y===0||!mask[p-w])add(x,y,x+1,y);if(x===w-1||!mask[p+1])add(x+1,y,x+1,y+1);if(y===h-1||!mask[p+w])add(x+1,y+1,x,y+1);if(x===0||!mask[p-1])add(x,y+1,x,y)}const paths=[];let guard=0;while(edges.size&&guard++<mask.length*4){const first=edges.keys().next().value,parts=first.split(",").map(Number);let x=parts[0],y=parts[1],sx=x,sy=y,commands=["M"+x+" "+y],prevDir=-1,steps=0;while(steps++<mask.length*4){const arr=edges.get(key(x,y));if(!arr||!arr.length)break;let choice=0;if(arr.length>1&&prevDir>=0){const preference=[(prevDir+1)%4,prevDir,(prevDir+3)%4,(prevDir+2)%4];let score=99;arr.forEach((pt,i)=>{const dir=pt[0]>x?0:pt[1]>y?1:pt[0]<x?2:3;const rank=preference.indexOf(dir);if(rank<score){score=rank;choice=i}})}const [nx,ny]=arr.splice(choice,1)[0];if(!arr.length)edges.delete(key(x,y));const dir=nx>x?0:ny>y?1:nx<x?2:3;if(prevDir!==-1&&dir!==prevDir)commands.push("L"+x+" "+y);prevDir=dir;x=nx;y=ny;if(x===sx&&y===sy)break}if(x===sx&&y===sy&&commands.length>1){commands.push("Z");paths.push(commands.join(" "))}}return paths.join(" ")}
  function svgDoc(paths,w,h,fill,title){return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><title>'+escapeXml(title)+'</title><path fill="'+fill+'" fill-rule="evenodd" d="'+paths+'"/></svg>'}
  function escapeXml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]))}
  function exportManualSvgs(){state.layers.forEach((l,i)=>{const mask=alphaMask(l);const paths=traceMask(mask,state.width,state.height);downloadBlob(new Blob([svgDoc(paths,state.width,state.height,"#000000",l.name+" film positive")],{type:"image/svg+xml"}),"layer-"+String(i+1).padStart(2,"0")+"-"+safeName(l.name)+".svg")})}
  function safeName(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"layer"}

  function rgbHex(r,g,b){return "#"+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("")}
  function colorDistance(a,b){const dr=a[0]-b[0],dg=a[1]-b[1],db=a[2]-b[2];return dr*dr*.299+dg*dg*.587+db*db*.114}
  function separateImage(){if(!auto.image)return;const w=auto.width,h=auto.height,k=Number($("inkCount").value)+1;const source=document.createElement("canvas");source.width=w;source.height=h;const sx=source.getContext("2d",{willReadFrequently:true});sx.drawImage(auto.image,0,0,w,h);const pixels=sx.getImageData(0,0,w,h).data,samples=[];const total=w*h,stride=Math.max(1,Math.floor(total/45000));for(let p=0;p<total;p+=stride){const i=p*4;if(pixels[i+3]>8)samples.push([pixels[i],pixels[i+1],pixels[i+2]])}if(!samples.length)return;let centers=[samples[0]];while(centers.length<k){let best=null,bestD=-1;for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(samples.length/10000))){const s=samples[i];let d=Infinity;for(const c of centers)d=Math.min(d,colorDistance(s,c));if(d>bestD){bestD=d;best=s}}centers.push([...best])}for(let iter=0;iter<10;iter++){const sums=Array.from({length:k},()=>[0,0,0,0]);for(const s of samples){let bi=0,bd=Infinity;for(let j=0;j<k;j++){const d=colorDistance(s,centers[j]);if(d<bd){bd=d;bi=j}}const a=sums[bi];a[0]+=s[0];a[1]+=s[1];a[2]+=s[2];a[3]++}centers=centers.map((c,j)=>sums[j][3]?[sums[j][0]/sums[j][3],sums[j][1]/sums[j][3],sums[j][2]/sums[j][3]]:c)}const masks=Array.from({length:k},()=>new Uint8Array(total));for(let p=0;p<total;p++){const i=p*4;if(pixels[i+3]<=8)continue;const rgb=[pixels[i],pixels[i+1],pixels[i+2]];let bi=0,bd=Infinity;for(let j=0;j<k;j++){const d=colorDistance(rgb,centers[j]);if(d<bd){bd=d;bi=j}}masks[bi][p]=1}const order=centers.map((c,i)=>({c,i,lum:c[0]*.2126+c[1]*.7152+c[2]*.0722})).sort((a,b)=>a.lum-b.lum);auto.baseColor=rgbHex(...order[0].c);$("baseColorPicker").value=auto.baseColor;$("baseColorHex").value=auto.baseColor.toUpperCase();auto.inks=order.slice(1).map((o,idx)=>({id:idx,color:rgbHex(...o.c),mask:masks[o.i],visible:true,coverage:masks[o.i].reduce((a,v)=>a+v,0)/total}));const speck=Number($("speckleSize").value);if(speck>0)auto.inks.forEach(ink=>removeSpeckles(ink.mask,w,h,speck));auto.processed=true;auto.facets=null;buildFacetMap();auto.stage="quantized";document.querySelectorAll(".stage-btn").forEach(b=>b.classList.toggle("active",b.dataset.stage==="quantized"));refreshStageInkFilter();renderAutoList();renderAuto();$("autoStatus").textContent="Separation complete. Review the ink colors, then export SVG film positives or the combined color SVG.";$("exportAllSvgBtn").disabled=false;$("exportCompositeSvgBtn").disabled=false;$("exportPngBtn").disabled=false;$("exportPaletteBtn").disabled=false;$("exportTransferSvgBtn").disabled=false}
  function removeSpeckles(mask,w,h,minSize){const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length);for(let p=0;p<mask.length;p++){if(!mask[p]||seen[p])continue;let a=0,b=0;q[b++]=p;seen[p]=1;while(a<b){const z=q[a++],x=z%w,y=(z/w)|0;for(const v of [z-1,z+1,z-w,z+w]){if(v<0||v>=mask.length)continue;const vx=v%w,vy=(v/w)|0;if(Math.abs(vx-x)+Math.abs(vy-y)!==1)continue;if(mask[v]&&!seen[v]){seen[v]=1;q[b++]=v}}}if(b<=minSize*minSize)for(let j=0;j<b;j++)mask[q[j]]=0}}
  function renderAutoList(){const box=$("autoInkList");box.innerHTML="";$("autoInkCount").textContent=auto.inks.length+" INKS";auto.inks.forEach((ink,i)=>{const row=document.createElement("div");row.className="ink-row"+(ink.visible?"":" hidden");const sw=document.createElement("div");sw.className="ink-swatch";sw.style.background=ink.color;const info=document.createElement("div");info.className="ink-info";const strong=document.createElement("strong");strong.textContent="Ink "+String(i+1).padStart(2,"0");const small=document.createElement("small");small.textContent=(ink.coverage*100).toFixed(1)+"% coverage";info.append(strong,small);const color=document.createElement("input");color.type="color";color.value=ink.color;color.title="Pick ink color";const hex=document.createElement("input");hex.type="text";hex.className="ink-hex";hex.value=ink.color.toUpperCase();hex.maxLength=7;hex.setAttribute("aria-label","Ink "+(i+1)+" HEX color code");color.addEventListener("input",()=>{ink.color=color.value.toLowerCase();hex.value=ink.color.toUpperCase();sw.style.background=ink.color;renderAuto()});hex.addEventListener("change",()=>{let value=hex.value.trim();if(!value.startsWith("#"))value="#"+value;if(/^#[0-9a-fA-F]{6}$/.test(value)){ink.color=value.toLowerCase();color.value=ink.color;hex.value=ink.color.toUpperCase();sw.style.background=ink.color;renderAuto()}else{hex.value=ink.color.toUpperCase()}});const eye=document.createElement("button");eye.type="button";eye.textContent=ink.visible?"◉":"○";eye.title="Show or hide ink";eye.addEventListener("click",()=>{ink.visible=!ink.visible;renderAutoList();renderAuto()});row.append(sw,info,hex,color,eye);box.append(row)})}
  const stageNames={quantized:"Quantized Image",reduction:"Facet Reduction",tracing:"Border Tracing",segmentation:"Border Segmentation",placement:"Color Placement",final:"Final Output"};
  const stageDescriptions={quantized:"Original spot-color separation. This remains the source for every Paint by Number stage.",reduction:"Small connected color regions are merged into neighboring regions to create cleaner, larger facets.",tracing:"Every facet boundary is traced as a closed contour, including internal lines between neighboring colors.",segmentation:"Facet contours are rendered as clean, connected outlines for the numbered template.",placement:"Each facet receives its corresponding ink number, repeated wherever that color forms a separate region.",final:"Clean black-and-white transfer pattern. Number labels are optional and are off by default."};
  function activeStageInks(){const selected=$("stageInkFilter").value;return auto.inks.filter((ink,i)=>ink.visible&&(selected==="all"||Number(selected)===i))}
  function paintAutoComposite(inks){const out=autoCtx.createImageData(auto.width,auto.height),d=out.data,base=hexRgb(auto.baseColor);for(let p=0;p<auto.width*auto.height;p++){const i=p*4;d[i]=base[0];d[i+1]=base[1];d[i+2]=base[2];d[i+3]=255;for(const ink of inks){if(ink.mask[p]){const c=hexRgb(ink.color);d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];break}}}autoCtx.putImageData(out,0,0)}
  function largestRegionPoint(mask){const w=auto.width,h=auto.height,n=w*h,seen=new Uint8Array(n),queue=new Int32Array(n);let best=null,bestSize=0;for(let p=0;p<n;p++){if(!mask[p]||seen[p])continue;let a=0,b=0,sx=0,sy=0;queue[b++]=p;seen[p]=1;while(a<b){const z=queue[a++],x=z%w,y=(z/w)|0;sx+=x;sy+=y;for(const v of [z-1,z+1,z-w,z+w]){if(v<0||v>=n)continue;const vx=v%w,vy=(v/w)|0;if(Math.abs(vx-x)+Math.abs(vy-y)!==1)continue;if(mask[v]&&!seen[v]){seen[v]=1;queue[b++]=v}}}if(b>bestSize){bestSize=b;best=[sx/b,sy/b]}}return best}
  function drawStageBoundaries(inks,segmented){autoCtx.lineJoin="round";autoCtx.lineCap="round";inks.forEach(ink=>{const pathText=traceMask(ink.mask,auto.width,auto.height);if(!pathText)return;autoCtx.strokeStyle=segmented?"rgba(20,19,16,.78)":"#171713";autoCtx.lineWidth=segmented?Math.max(1.5,Math.min(auto.width,auto.height)/700):1;try{autoCtx.stroke(new Path2D(pathText))}catch(e){}})}
  function buildFacetMap(){
    const w=auto.width,h=auto.height,n=w*h,base=auto.inks.length;
    const labels=new Int16Array(n);labels.fill(base);
    // The original separated ink masks remain the only color source.
    for(let i=0;i<auto.inks.length;i++){
      const mask=auto.inks[i].mask;
      for(let p=0;p<n;p++)if(mask[p])labels[p]=i;
    }
    const strength=Number($("facetReduction").value||3);
    // Map the UI level to a practical small-facet threshold. Level 3 ~= 18 px,
    // close to the reference generator's default 20-pixel facet threshold.
    const minArea=Math.max(4,Math.round(strength*strength*2));
    const facetMap=new Int32Array(n);facetMap.fill(-1);
    const queue=new Int32Array(n),components=[];
    // First identify connected facets, not merely colors. Separate islands of
    // the same ink remain independent facets during reduction.
    for(let start=0;start<n;start++){
      if(facetMap[start]!==-1)continue;
      const id=components.length,color=labels[start];
      let head=0,tail=0,minX=w,minY=h,maxX=0,maxY=0;
      queue[tail++]=start;facetMap[start]=id;
      while(head<tail){
        const p=queue[head++],x=p%w,y=(p/w)|0;
        if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
        if(x>0){const q=p-1;if(facetMap[q]===-1&&labels[q]===color){facetMap[q]=id;queue[tail++]=q}}
        if(x+1<w){const q=p+1;if(facetMap[q]===-1&&labels[q]===color){facetMap[q]=id;queue[tail++]=q}}
        if(y>0){const q=p-w;if(facetMap[q]===-1&&labels[q]===color){facetMap[q]=id;queue[tail++]=q}}
        if(y+1<h){const q=p+w;if(facetMap[q]===-1&&labels[q]===color){facetMap[q]=id;queue[tail++]=q}}
      }
      components.push({id,color,size:tail,minX,minY,maxX,maxY});
    }
    const distance=new Uint16Array(n),owner=new Uint8Array(n);
    const labelDistance=(a,b)=>{
      const ca=a===base?hexRgb(auto.baseColor):hexRgb(auto.inks[a].color);
      const cb=b===base?hexRgb(auto.baseColor):hexRgb(auto.inks[b].color);
      return colorDistance(ca,cb);
    };
    // Match the reference reducer's large-to-small processing order. Each
    // deleted facet is redistributed pixel-by-pixel to its nearest neighbour,
    // with color distance resolving equal-distance ties.
    components.sort((a,b)=>b.size-a.size);
    for(const facet of components){
      if(facet.size>=minArea)continue;
      let head=0,tail=0;
      const {id,color,minX,minY,maxX,maxY}=facet;
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const p=y*w+x;if(facetMap[p]!==id)continue;
        distance[p]=0;
        const consider=q=>{
          if(facetMap[q]===id)return;
          const candidate=labels[q];
          if(distance[p]===0){distance[p]=1;owner[p]=candidate;queue[tail++]=p}
          else if(labelDistance(color,candidate)<labelDistance(color,owner[p]))owner[p]=candidate;
        };
        if(x>0)consider(p-1);if(x+1<w)consider(p+1);if(y>0)consider(p-w);if(y+1<h)consider(p+w);
      }
      // Multi-source flood fill inside this facet creates a Voronoi-like
      // handoff to surrounding facets instead of recoloring the whole island
      // to whichever neighbour has the longest shared edge.
      while(head<tail){
        const p=queue[head++],x=p%w,y=(p/w)|0,nextDistance=distance[p]+1;
        const spread=q=>{
          if(facetMap[q]!==id)return;
          if(distance[q]===0||nextDistance<distance[q]){
            distance[q]=nextDistance;owner[q]=owner[p];queue[tail++]=q;
          }else if(nextDistance===distance[q]&&labelDistance(color,owner[p])<labelDistance(color,owner[q])){
            owner[q]=owner[p];queue[tail++]=q;
          }
        };
        if(x>0)spread(p-1);if(x+1<w)spread(p+1);if(y>0)spread(p-w);if(y+1<h)spread(p+w);
      }
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const p=y*w+x;if(facetMap[p]===id){if(distance[p]!==0)labels[p]=owner[p];distance[p]=0}
      }
    }
    const masks=Array.from({length:base+1},()=>new Uint8Array(n));
    for(let p=0;p<n;p++)masks[labels[p]][p]=1;
    auto.facets={labels,masks,minArea,facetCount:components.length};
  }
  function facetComponents(mask){
    const w=auto.width,h=auto.height,n=w*h,seen=new Uint8Array(n),q=new Int32Array(n),regions=[];
    for(let start=0;start<n;start++){if(!mask[start]||seen[start])continue;let a=0,b=0,sx=0,sy=0;q[b++]=start;seen[start]=1;
      while(a<b){const p=q[a++],x=p%w,y=(p/w)|0;sx+=x;sy+=y;
        const ns=[];if(x>0)ns.push(p-1);if(x<w-1)ns.push(p+1);if(y>0)ns.push(p-w);if(y<h-1)ns.push(p+w);
        for(const z of ns)if(mask[z]&&!seen[z]){seen[z]=1;q[b++]=z}
      }
      regions.push({size:b,x:sx/b,y:sy/b});
    }return regions;
  }
  // Trace shared facet boundaries as continuous polylines. Each grid edge is stored once,
  // so adjacent facets cannot create doubled or misaligned outlines.
  function buildBoundaryPaths(inkFilter,useOriginalMasks=false){
    if(!useOriginalMasks&&!auto.facets)buildFacetMap();
    const w=auto.width,h=auto.height;
    let labels;
    if(useOriginalMasks){
      labels=new Uint8Array(w*h);
      labels.fill(auto.inks.length);
      auto.inks.forEach((ink,index)=>{
        if(!ink.visible)return;
        for(let p=0;p<labels.length;p++)if(ink.mask[p])labels[p]=index;
      });
    }else labels=auto.facets.labels;
    const selected=inkFilter==="all"?null:Number(inkFilter);
    const horizontal=new Uint8Array(w*(h+1));
    const vertical=new Uint8Array((w+1)*h);
    const visitedH=new Uint8Array(horizontal.length);
    const visitedV=new Uint8Array(vertical.length);
    const visibleLabel=label=>label===auto.inks.length||(auto.inks[label]&&auto.inks[label].visible);
    const shouldDraw=(a,b)=>{
      if(selected!==null)return auto.inks[selected]?.visible&&((a===selected)!==(b===selected));
      return a!==b&&visibleLabel(a)&&visibleLabel(b);
    };
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++){
        const p=y*w+x,label=labels[p];
        if(x+1<w&&shouldDraw(label,labels[p+1]))vertical[y*(w+1)+x+1]=1;
        if(y+1<h&&shouldDraw(label,labels[p+w]))horizontal[(y+1)*w+x]=1;
        if(x===0&&visibleLabel(label))vertical[y*(w+1)]=1;
        if(x===w-1&&visibleLabel(label))vertical[y*(w+1)+w]=1;
        if(y===0&&visibleLabel(label))horizontal[x]=1;
        if(y===h-1&&visibleLabel(label))horizontal[h*w+x]=1;
      }
    }
    const incident=(x,y)=>{
      const out=[];
      if(x>0){const i=y*w+x-1;if(horizontal[i])out.push([0,i,x-1,y])}
      if(x<w){const i=y*w+x;if(horizontal[i])out.push([0,i,x+1,y])}
      if(y>0){const i=(y-1)*(w+1)+x;if(vertical[i])out.push([1,i,x,y-1])}
      if(y<h){const i=y*(w+1)+x;if(vertical[i])out.push([1,i,x,y+1])}
      return out;
    };
    const isVisited=e=>e[0]===0?visitedH[e[1]]:visitedV[e[1]];
    const markVisited=e=>{if(e[0]===0)visitedH[e[1]]=1;else visitedV[e[1]]=1};
    const paths=[];
    const walk=(sx,sy,first)=>{
      const pts=[[sx,sy]];let x=sx,y=sy,e=first,guard=0;
      while(e&&guard++<w*h*4){
        if(isVisited(e))break;
        markVisited(e);
        x=e[2];y=e[3];pts.push([x,y]);
        if(x===sx&&y===sy)break;
        const around=incident(x,y);
        if(around.length!==2)break;
        const next=around.find(v=>!isVisited(v));
        if(!next)break;
        e=next;
      }
      if(pts.length>1)paths.push(pts);
    };
    // Start at endpoints and junctions first, preventing a path from being joined
    // through a multi-way intersection.
    const degree=(x,y)=>{
      let count=0;
      if(x>0&&horizontal[y*w+x-1])count++;
      if(x<w&&horizontal[y*w+x])count++;
      if(y>0&&vertical[(y-1)*(w+1)+x])count++;
      if(y<h&&vertical[y*(w+1)+x])count++;
      return count;
    };
    for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
      if(degree(x,y)!==2){
        const around=incident(x,y);
        for(const e of around)if(!isVisited(e))walk(x,y,e);
      }
    }
    // Any remaining edges belong to closed contours.
    for(let y=0;y<=h;y++)for(let x=0;x<w;x++){
      const i=y*w+x;if(horizontal[i]&&!visitedH[i])walk(x,y,[0,i,x+1,y]);
    }
    for(let y=0;y<h;y++)for(let x=0;x<=w;x++){
      const i=y*(w+1)+x;if(vertical[i]&&!visitedV[i])walk(x,y,[1,i,x,y+1]);
    }
    return paths;
  }
  function reduceBoundaryPath(points,passes){
    let result=points;
    for(let pass=0;pass<passes;pass++){
      if(result.length<=5)break;
      const next=[result[0]];
      for(let i=1;i<result.length-2;i+=2){
        const a=result[i],b=result[i+1];
        const onOuter=p=>p[0]===0||p[1]===0||p[0]===auto.width||p[1]===auto.height;
        if(onOuter(a)||onOuter(b)){next.push(a,b)}
        else next.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);
      }
      next.push(result[result.length-1]);
      result=next;
    }
    return result;
  }
  function drawBoundaryPath(ctx,points,smooth){
    if(!points.length)return;
    const pts=smooth?reduceBoundaryPath(points,2):points;
    ctx.moveTo(pts[0][0],pts[0][1]);
    if(smooth&&pts.length>3){
      for(let i=1;i<pts.length-1;i++){
        const a=pts[i],b=pts[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
        ctx.quadraticCurveTo(a[0],a[1],mx,my);
      }
      ctx.lineTo(pts[pts.length-1][0],pts[pts.length-1][1]);
    }else{
      for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    }
    if(pts.length>2&&pts[0][0]===pts[pts.length-1][0]&&pts[0][1]===pts[pts.length-1][1])ctx.closePath();
  }
  function drawFacetLines(inkFilter,segmented){
    autoCtx.fillStyle="#fff";autoCtx.fillRect(0,0,auto.width,auto.height);
    autoCtx.strokeStyle="#171713";
    autoCtx.lineWidth=Math.max(1,Math.min(auto.width,auto.height)/(segmented?900:1200));
    autoCtx.lineJoin="round";autoCtx.lineCap="round";autoCtx.beginPath();
    const paths=buildBoundaryPaths(inkFilter);
    paths.forEach(path=>drawBoundaryPath(autoCtx,path,segmented));
    autoCtx.stroke();
  }
  function boundaryPathSvg(points,smooth){
    const pts=smooth?reduceBoundaryPath(points,2):points;
    if(!pts.length)return "";
    let d="M "+pts[0][0].toFixed(2)+" "+pts[0][1].toFixed(2)+" ";
    if(smooth&&pts.length>3){
      for(let i=1;i<pts.length-1;i++){
        const a=pts[i],b=pts[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
        d+="Q "+a[0].toFixed(2)+" "+a[1].toFixed(2)+" "+mx.toFixed(2)+" "+my.toFixed(2)+" ";
      }
      const last=pts[pts.length-1];d+="L "+last[0].toFixed(2)+" "+last[1].toFixed(2)+" ";
    }else for(let i=1;i<pts.length;i++)d+="L "+pts[i][0]+" "+pts[i][1]+" ";
    if(pts.length>2&&pts[0][0]===pts[pts.length-1][0]&&pts[0][1]===pts[pts.length-1][1])d+="Z";
    return d;
  }
  function drawFacetNumbers(inkFilter){
    if(!auto.facets)buildFacetMap();
    const chosen=inkFilter==="all"?null:Number(inkFilter);
    auto.facets.masks.forEach((mask,label)=>{
      if(label<auto.inks.length&&!auto.inks[label].visible)return;
      if(chosen!==null&&label!==chosen)return;
      const regions=facetComponents(mask);
      regions.forEach(region=>{
        if(region.size<Math.max(20,auto.width*auto.height/12000))return;
        const num=label===auto.inks.length?"":String(label+1);if(!num)return;
        const x=region.x,y=region.y,r=Math.max(8,Math.min(17,Math.min(auto.width,auto.height)/38));
        autoCtx.font="700 "+Math.max(9,r)+"px Arial";autoCtx.textAlign="center";autoCtx.textBaseline="middle";
        const tw=autoCtx.measureText(num).width;autoCtx.fillStyle="#fff";autoCtx.fillRect(x-tw/2-3,y-r/2-2,tw+6,r+4);
        autoCtx.fillStyle="#171713";autoCtx.fillText(num,x,y);
      });
    });
  }
  function renderAuto(){
    if(!auto.processed)return;
    autoCanvas.width=auto.width;autoCanvas.height=auto.height;autoCanvas.classList.add("ready");$("autoEmpty").hidden=true;
    autoCtx.clearRect(0,0,auto.width,auto.height);
    const stage=auto.stage||"quantized",selected=$("stageInkFilter").value;
    const visible=auto.inks.filter(v=>v.visible);
    if(stage==="reduction"){
      if(!auto.facets)buildFacetMap();
      const out=autoCtx.createImageData(auto.width,auto.height),d=out.data,labels=auto.facets.labels;
      for(let p=0;p<labels.length;p++){const label=labels[p],c=label===auto.inks.length?hexRgb(auto.baseColor):hexRgb(auto.inks[label].color),i=p*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}
      autoCtx.putImageData(out,0,0);
    }else if(stage==="tracing"||stage==="segmentation"){
      drawFacetLines(selected,stage==="segmentation");
    }else if(stage==="placement"){
      drawFacetLines(selected,true);drawFacetNumbers(selected);
    }else if(stage==="final"){
      drawFacetLines(selected,true);
      if($("showFacetNumbers").checked)drawFacetNumbers(selected);
    }else{
      paintAutoComposite(visible);
      if(auto.view==="separations"){
        const out=autoCtx.createImageData(auto.width,auto.height),d=out.data;
        for(let p=0;p<auto.width*auto.height;p++)if(auto.inks.some(v=>v.visible&&v.mask[p])){const i=p*4;d[i]=25;d[i+1]=25;d[i+2]=23;d[i+3]=255}
        autoCtx.putImageData(out,0,0);
      }
    }
    $("autoPreviewTitle").textContent=stageNames[stage]||"Your separated artwork";
    $("stageDescription").textContent=stageDescriptions[stage]||stageDescriptions.quantized;
    $("autoCanvasInfo").textContent=auto.width+" × "+auto.height+" PX / "+auto.inks.length+" INKS";
  }
  function hexRgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
  function refreshStageInkFilter(){const select=$("stageInkFilter"),value=select.value;select.innerHTML='<option value="all">All inks</option>'+auto.inks.map((ink,i)=>'<option value="'+i+'">Ink '+String(i+1).padStart(2,"0")+'</option>').join("");if([...select.options].some(o=>o.value===value))select.value=value}
  function exportAutoPng(){const previous=auto.stage,previousView=auto.view;auto.stage="final";auto.view="composite";renderAuto();autoCanvas.toBlob(blob=>{if(blob)downloadBlob(blob,"paint-by-layer-final-output.png");else alert("Could not export PNG.");auto.stage=previous;auto.view=previousView;renderAuto()},"image/png")}
  function exportTransferSvg(){
    if(!auto.processed)return;
    const selected=$("stageInkFilter").value;
    const paths=buildBoundaryPaths(selected,true).map(p=>boundaryPathSvg(p,false)).filter(Boolean);
    const exportWidth=2000,exportHeight=3000;
    const scale=Math.min(exportWidth/auto.width,exportHeight/auto.height);
    const offsetX=(exportWidth-auto.width*scale)/2;
    const offsetY=(exportHeight-auto.height*scale)/2;
    const lineWidth=1.2/scale;
    const pathMarkup=paths.map(d=>'<path d="'+d+'"/>').join("");
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+exportWidth+'px" height="'+exportHeight+'px" viewBox="0 0 '+exportWidth+' '+exportHeight+'"><title>Paint by Layer — transfer outline</title><rect width="100%" height="100%" fill="#ffffff"/><g transform="translate('+offsetX.toFixed(4)+' '+offsetY.toFixed(4)+') scale('+scale.toFixed(6)+')" fill="none" stroke="#171713" stroke-width="'+lineWidth.toFixed(4)+'" stroke-linecap="round" stroke-linejoin="round">'+pathMarkup+'</g></svg>';
    downloadBlob(new Blob([svg],{type:"image/svg+xml"}),"paint-by-layer-transfer-2000x3000.svg");
  }
  function exportPalette(){const pad=28,row=58,w=620,h=pad*2+auto.inks.length*row+70,c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fbfaf6";x.fillRect(0,0,w,h);x.fillStyle="#171713";x.font="bold 20px Arial";x.fillText("PAINT BY LAYER — INK PALETTE",pad,36);x.fillStyle=auto.baseColor;x.fillRect(pad,52,28,28);x.fillStyle="#171713";x.font="13px Arial";x.fillText("BASE / PAPER  "+auto.baseColor.toUpperCase(),pad+42,71);auto.inks.forEach((ink,i)=>{const y=104+i*row;x.fillStyle=ink.color;x.fillRect(pad,y,34,34);x.strokeStyle="#0002";x.strokeRect(pad,y,34,34);x.fillStyle="#171713";x.font="bold 13px Arial";x.fillText("INK "+String(i+1).padStart(2,"0"),pad+52,y+14);x.font="12px monospace";x.fillStyle="#77746b";x.fillText(ink.color.toUpperCase(),pad+52,y+31)});downloadCanvas(c,"paint-by-layer-palette.png")}
  function exportAutoSvgs(){auto.inks.forEach((ink,i)=>{const paths=traceMask(ink.mask,auto.width,auto.height);downloadBlob(new Blob([svgDoc(paths,auto.width,auto.height,"#000000","Ink "+(i+1)+" film positive")],{type:"image/svg+xml"}),"ink-"+String(i+1).padStart(2,"0")+"-film-positive.svg")})}
  function exportCompositeSvg(){
    if(!auto.processed)return;
    const exportWidth=2000,exportHeight=3000;
    const scale=Math.min(exportWidth/auto.width,exportHeight/auto.height);
    const offsetX=(exportWidth-auto.width*scale)/2;
    const offsetY=(exportHeight-auto.height*scale)/2;
    let body='<rect width="'+exportWidth+'" height="'+exportHeight+'" fill="'+auto.baseColor+'"/><g transform="translate('+offsetX.toFixed(4)+' '+offsetY.toFixed(4)+') scale('+scale.toFixed(6)+')">';
    auto.inks.forEach(ink=>{
      if(!ink.visible)return;
      body+='<path fill="'+ink.color+'" fill-rule="evenodd" d="'+traceMask(ink.mask,auto.width,auto.height)+'"/>';
    });
    body+='</g>';
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+exportWidth+'px" height="'+exportHeight+'px" viewBox="0 0 '+exportWidth+' '+exportHeight+'">'+body+'</svg>';
    downloadBlob(new Blob([svg],{type:"image/svg+xml"}),"paint-by-layer-combined-2000x3000.svg");
  }
  $("exportBtn").addEventListener("click",()=>downloadCanvas(numberedManual(),"paint-by-layer-numbered.png"));$("exportCompositeBtn").addEventListener("click",()=>downloadCanvas(compositeManual(),"paint-by-layer-color.png"));$("exportGuideBtn").addEventListener("click",()=>downloadCanvas(guideCanvas(),"paint-by-layer-color-guide.png"));$("exportManualSvgBtn").addEventListener("click",exportManualSvgs);$("showAllBtn").addEventListener("click",()=>{state.layers.forEach(l=>l.visible=true);renderList();renderManual()});
  $("resetBtn").addEventListener("click",()=>{state.layers=[];state.width=state.height=0;state.reference=null;$("fileInput").value="";$("referenceInput").value="";$("referenceStatus").textContent="Not added. This image will not be numbered.";renderList();renderManual();auto.image=null;auto.inks=[];auto.facets=null;auto.processed=false;$("autoFileInput").value="";$("separateBtn").disabled=true;$("exportAllSvgBtn").disabled=true;$("exportCompositeSvgBtn").disabled=true;$("exportPngBtn").disabled=true;$("exportPaletteBtn").disabled=true;$("exportTransferSvgBtn").disabled=true;$("autoCanvas").classList.remove("ready");$("autoEmpty").hidden=false;$("autoInkList").innerHTML='<p class="empty-state">Your separated colors will appear here.</p>';$("autoInkCount").textContent="0 INKS";$("autoCanvasInfo").textContent="NO IMAGE LOADED"});
  $("fileInput").addEventListener("change",e=>addFiles(e.target.files));$("referenceInput").addEventListener("change",e=>addReference(e.target.files[0]));document.querySelectorAll(".view-btn").forEach(b=>b.addEventListener("click",()=>{state.view=b.dataset.view;document.querySelectorAll(".view-btn").forEach(x=>x.classList.toggle("active",x===b));renderManual()}));
  $("inkCount").addEventListener("input",e=>$("inkCountValue").textContent=e.target.value+" inks");$("speckleSize").addEventListener("input",e=>$("speckleValue").textContent=e.target.value+" px");
  $("chooseAutoImage").addEventListener("click",()=>{$("autoFileInput").click()});
  function setBaseColor(value){let v=value.trim();if(!v.startsWith("#"))v="#"+v;if(!/^#[0-9a-fA-F]{6}$/.test(v))return;auto.baseColor=v.toLowerCase();$("baseColorPicker").value=auto.baseColor;$("baseColorHex").value=auto.baseColor.toUpperCase();renderAuto()}
  $("baseColorPicker").addEventListener("input",e=>setBaseColor(e.target.value));$("baseColorHex").addEventListener("change",e=>{const v=e.target.value;setBaseColor(v);if(!/^#?[0-9a-fA-F]{6}$/.test(v.trim()))e.target.value=auto.baseColor.toUpperCase()});
  $("autoFileInput").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;if(!f.type.startsWith("image/")&&!/\.(jpe?g|png|webp)$/i.test(f.name)){$("autoStatus").textContent="Unsupported file. Please choose a JPG, PNG, or WebP image.";e.target.value="";return}try{auto.image=await loadImage(f);const scale=Math.min(1,1800/Math.max(auto.image.naturalWidth,auto.image.naturalHeight),Math.sqrt(1800000/(auto.image.naturalWidth*auto.image.naturalHeight)));auto.width=Math.max(1,Math.round(auto.image.naturalWidth*scale));auto.height=Math.max(1,Math.round(auto.image.naturalHeight*scale));auto.sourceName=f.name;auto.processed=false;$("separateBtn").disabled=false;$("autoStatus").textContent="Loaded "+f.name+" ("+auto.image.naturalWidth+" × "+auto.image.naturalHeight+" px). Processing size: "+auto.width+" × "+auto.height+" px. Choose your ink count and separate.";autoCanvas.classList.remove("ready");$("autoEmpty").hidden=false;$("autoCanvasInfo").textContent=auto.width+" × "+auto.height+" PX"}catch(err){console.error("Image upload failed:",err);$("autoStatus").textContent="Could not open this image. Please try a JPG or PNG file. Details: "+err.message}finally{e.target.value=""}});
  $("separateBtn").addEventListener("click",()=>{try{$("separateBtn").disabled=true;$("separateBtn").textContent="Separating…";setTimeout(()=>{try{separateImage()}catch(e){console.error(e);alert("Separation failed: "+e.message)}finally{$("separateBtn").disabled=false;$("separateBtn").textContent="Separate colors"}},30)}catch(e){alert(e.message)}});
  document.querySelectorAll(".auto-view-btn").forEach(b=>b.addEventListener("click",()=>{auto.view=b.dataset.autoView;document.querySelectorAll(".auto-view-btn").forEach(x=>x.classList.toggle("active",x===b));renderAuto()}));
  $("exportAllSvgBtn").addEventListener("click",exportAutoSvgs);$("exportCompositeSvgBtn").addEventListener("click",exportCompositeSvg);$("exportPngBtn").addEventListener("click",exportAutoPng);$("exportPaletteBtn").addEventListener("click",exportPalette);$("exportTransferSvgBtn").addEventListener("click",exportTransferSvg);$("showFacetNumbers").addEventListener("change",renderAuto);$("stageInkFilter").addEventListener("change",renderAuto);$("facetReduction").addEventListener("input",e=>{ $("facetReductionValue").textContent=e.target.value+" level";auto.facets=null;if(auto.processed){buildFacetMap();renderAuto()}});document.querySelectorAll(".stage-btn").forEach(b=>b.addEventListener("click",()=>{auto.stage=b.dataset.stage;document.querySelectorAll(".stage-btn").forEach(x=>x.classList.toggle("active",x===b));renderAuto()}));
  document.querySelectorAll(".workflow-tab").forEach(b=>b.addEventListener("click",()=>{const autoMode=b.dataset.workflow==="automatic";document.querySelectorAll(".workflow-tab").forEach(x=>x.classList.toggle("active",x===b));$("automaticWorkspace").hidden=!autoMode;$("manualWorkspace").hidden=autoMode}));
  const dz=$("dropzone");["dragenter","dragover"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add("drag")}));["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("drag")}));dz.addEventListener("drop",e=>addFiles(e.dataTransfer.files));
  const adz=$("autoDropzone");["dragenter","dragover"].forEach(ev=>adz.addEventListener(ev,e=>{e.preventDefault();adz.classList.add("drag")}));["dragleave","drop"].forEach(ev=>adz.addEventListener(ev,e=>{e.preventDefault();adz.classList.remove("drag")}));adz.addEventListener("drop",e=>{const f=[...e.dataTransfer.files].find(x=>x.type.startsWith("image/"));if(f){const dt=new DataTransfer();dt.items.add(f);$("autoFileInput").files=dt.files;$("autoFileInput").dispatchEvent(new Event("change"))}});
  renderList();updateInfo();
})();