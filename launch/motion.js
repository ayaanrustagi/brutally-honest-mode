/* One native scrollbar poses the character, candy and words in both directions. */
(() => {
  const reel = $(".reel"), hero = $(".hero"), character = $(".character");
  const title = $(".hero h1"), letters = [...document.querySelectorAll("#letters path")];
  const controls = [$(".lower"),$(".scroll")];
  const candies = [...hero.querySelectorAll(".sweet")];
  const compact = matchMedia("(max-width:800px)");
  const canPin = matchMedia("(min-height:560px)");
  const clamp = t => Math.min(1,Math.max(0,t));
  const step = (x,a,b) => clamp((x-a)/(b-a));
  const smooth = t => t*t*(3-2*t);
  const ease = t => 1-(1-t)**3;
  const colors=["#ffeb93","#fb4878","#fffcdf","#2bd7c3","#ab164c"];
  const intro = ["Honest","Brutal","Roast Me"];
  const copy=["Fair feedback. No empty praise.","Get the verdict first, then the fixes.","One sharp joke. One useful tip."];
  const layer=document.createElement("div");
  layer.className="slides";
  const slides=intro.map((name,i)=>{
    const block=document.createElement("div");
    block.className="chapter";block.inert=true
    const word=document.createElement("div");
    word.className="word";word.setAttribute("aria-hidden","true")
    for(const c of name.toUpperCase()){
      const part=document.createElement("span")
      if(c!==" ")part.textContent=c
      word.append(part)
    }
    const tag=document.createElement("div");tag.className="tagline"
    const sentence=document.createElement("p");sentence.textContent=copy[i]
    const link=document.createElement("a")
    link.href="#demo";link.className="btn";link.textContent="Try "+name
    link.onclick=()=>choose(i,link)
    tag.append(sentence,link);block.append(word,tag);layer.append(block)
    return {block,word,chars:[...word.children],tag}
  })
  const canvas=document.createElement("canvas");canvas.className="toppings"
  canvas.setAttribute("aria-hidden","true")
  const ctx=canvas.getContext("2d")
  hero.append(layer,canvas)
  const accents=[...hero.querySelectorAll(".candy i")]
  const sections=[$(".try"),$(".more h2"),$(".tiles"),$(".copy"),$(".guide")]
  let width=0,height=0,travel=0,start=0,frame=0,last=-1,enabled=false,small=false;
  let bounds=[],centers=[]
  function measure(){
    enabled=!motion.matches&&canPin.matches
    small=compact.matches
    height=hero.offsetHeight;width=hero.offsetWidth
    const pin=Math.min(0,innerHeight-height)
    start=scrollY+reel.getBoundingClientRect().top-pin
    travel=Math.round(Math.min(innerHeight,1050)*(small?1.05:1.2))
    reel.style.setProperty("--pin",pin+"px")
    reel.style.setProperty("--frame",height+"px")
    reel.style.setProperty("--travel",travel+"px")
    reel.classList.toggle("playing",enabled)
    if(enabled&&ctx){
      const ratio=Math.min(devicePixelRatio,1.5)
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
    }
    centers=candies.map(el=>[el.offsetLeft+el.offsetWidth/2,el.offsetTop+el.offsetHeight/2])
    bounds=sections.map(el=>{
      let y=0
      for(let node=el;node;node=node.offsetParent)y+=node.offsetTop
      return y
    })
    if(!enabled){
      layer.inert=true
      for(const c of controls){c.inert=false;c.style.removeProperty("opacity");c.style.removeProperty("translate")}
      for(const el of [...letters,...candies,character,title,...accents])el.style.removeProperty("transform")
      hero.style.removeProperty("--depth")
      character.removeAttribute("data-tone")
      $(".shadow").style.removeProperty("opacity")
    }else layer.inert=false
    last=-1
    update()
  }
  // Each letter compresses against its baseline before lifting off.
  function launch(p){
    const gone=p>=.98
    title.style.visibility=gone?"hidden":""
    if(!gone)letters.forEach((path,i)=>{
      const t=step(p,.02+(i%8)*.038+(i>=8?.115:0),.52+(i%8)*.038+(i>=8?.115:0))
      const crouch=Math.sin(Math.PI*step(t,0,.39))
      const flight=step(t,.24,1)**2
      const side=(i%8)-3.5
      path.style.transform=t===0?"":'translate('+side*flight*36+'px,'+(-820*flight)+'px) rotate('+side*6*flight+'deg) scale('+(1+.1*crouch-.24*flight)+','+(1-.22*crouch+.48*flight)+')'
    })
    const fade=step(p,.06,.38)
    for(const el of controls){
      el.inert=fade>.8
      el.style.opacity=1-fade
      el.style.translate='0 '+(fade*55)+'px'
    }
  }
  function slide(s,phase,i){
    const {block,chars,tag,word}=s
    const enter=smooth(step(phase,.15,.84))
    const leave=step(phase,1.16,1.84)
    block.hidden=enter===0||leave>=1
    block.inert=phase<.78||phase>1.27
    if(block.hidden)return
    block.style.transform='translateY('+((1-enter)*104)+'%)'
    block.style.setProperty("--turn",((phase-1)*24+i*15)+"deg")
    const travel=1-ease(step(phase,.38,.88))
    word.style.transform='translateY('+(-travel*55)+'%) rotate('+((1-enter)*-7-2+leave*8)+'deg)'
    chars.forEach((el,j)=>{
      const progress=step(phase,.43+j*.027,.84+j*.027)
      const bounce=Math.sin(progress*Math.PI*2.45)*(1-progress)
      const away=step(phase,1.13+j*.03,1.64+j*.03)
      const squash=Math.sin(Math.PI*step(away,0,.32))
      const y=100*(1-ease(progress))-22*bounce-235*away**2
      el.style.transform='translateY('+y+'%) rotate('+((1-progress)*((j%2?1:-1)*14)+(j-3)*away*8)+'deg) scale('+(1+.12*squash)+','+(1-.23*squash+.22*away)+')'
      el.style.opacity=step(progress,0,.27)
    })
    tag.style.opacity=step(phase,.48,.78)*(1-step(phase,1.1,1.34))
    tag.style.transform='translateY('+(48*(1-ease(step(phase,.46,.87))))+'px)'
  }
  function pose(pos,p){
    const phase=p%1,hop=Math.sin(Math.PI*phase)**2
    const sway=Math.sin(p*Math.PI)*hop
    const y=small?-.005:-.078
    const x=sway*width*(small?.108:.156)
    const up=height*(y*step(pos,.05,.9)-hop*(small?.068:.095))
    const landing=Math.sin(Math.PI*step(phase,.76,1))
    const tilt=pos*360 + sway*14
    const size=1+hop*.25+.046*landing
    character.style.transform='translate('+x+'px,'+up+'px) rotate('+tilt+'deg) scale('+size+','+(size-.12*landing)+')'
    $(".shadow").style.opacity=1-hop
    const tone=["","honest","brutal","roast"][Math.round(p)]
    if(tone)character.dataset.tone=tone
    else character.removeAttribute("data-tone")
    // Sweets sweep around the face on staggered elliptical paths.
    candies.forEach((el,i)=>{
      const [cx,cy]=centers[i]
      const angle=(i/6)*Math.PI*2+p*1.86+.28
      const depth=Math.sin(angle)
      const radius=(small?.411:.358)*width
      const tx=width*.5+Math.cos(angle)*radius-cx
      const ty=height*(.526+.165*depth)-cy
      const blend=smooth(step(pos,0,.77))
      const size=1+blend*((small?.74:.88)+.22*depth-1)
      el.style.transform='translate('+tx*blend+'px,'+ty*blend+'px) rotate(calc(var(--tilt) + '+(p*(i%2?119:-145))+'deg)) scale('+size+')'
    })
    accents.forEach((a,i)=>a.style.transform='translateY('+(Math.sin(p*4+i)-Math.sin(i))*65+'px)')
    return [width/2+x,character.offsetTop+character.offsetHeight*.5+up]
  }
  function sprinkles(pos,cx,cy){
    if(!ctx)return
    ctx.clearRect(0,0,width,height)
    const time=pos%1
    if(time===0)return
    const n=small?40:74
    for(let j=0;j<n;j++){
      const t=step(time,.07+(j%5)*.033,.82+(j%7)*.028)
      if(t===0||t===1)continue
      const angle=j*2.39996+Math.floor(pos)*.91
      const distance=(small?width*.54:height*.49)*(.72+(j%9)*.055)*ease(t)
      const x=cx+Math.cos(angle)*distance
      const y=cy+Math.sin(angle)*distance+height*(.41*t*t-.28*t)
      const scale=Math.sin(t*Math.PI)**.58*(small?.78:1)
      ctx.save();ctx.translate(x,y);ctx.rotate(angle+7*t)
      ctx.scale(scale,scale);ctx.fillStyle=colors[j%colors.length]
      ctx.beginPath();ctx.roundRect(-3,-8,6,16,3);ctx.fill();ctx.restore()
    }
  }
  function update(){
    frame=0
    document.body.classList.toggle("compact",scrollY>80)
    const pos=enabled?3*step(scrollY,start,start+travel):0
    if(pos!==last){
      last=pos
      title.style.visibility=""
      if(enabled){
        const t=Math.floor(pos),f=pos-t,p=t+smooth(step(f,0,.94))
        launch(pos)
        slides.forEach((s,i)=>slide(s,pos-i,i))
        const [cx,cy]=pose(pos,p)
        sprinkles(pos,cx,cy)
      }
    }
    sections.forEach((el,i)=>{
      const v=motion.matches?1:ease(step(innerHeight+scrollY-bounds[i],0,Math.min(innerHeight*.52,400)))
      el.style.translate=v===1?"":'0 '+((1-v)*(i%2?78:46))+'px'
      el.style.rotate=v===1?"":((1-v)*(i%2?9:-4))+'deg'
      el.style.opacity=v===1?"":String(.32+v*.68)
    })
  }
  function request(){if(!frame)frame=requestAnimationFrame(update)}
  addEventListener("scroll",request,{passive:true})
  addEventListener("resize",measure)
  motion.addEventListener("change",measure)
  document.fonts.ready.then(measure)
  new ResizeObserver(measure).observe($("#demo"))
  measure()
  // A small candy sprinkle burst confirms an explicit choice or successful copy.
  function burst(el){
    if(motion.matches||!el)return
    const r=el.getBoundingClientRect()
    if(r.bottom<0||r.top>innerHeight)return
    for(let i=0;i<16;i++){
      const bit=document.createElement("i")
      bit.className="sprinkle";bit.setAttribute("aria-hidden","true")
      bit.style.backgroundColor=colors[i%colors.length]
      bit.style.left=r.left+r.width*.5+"px";bit.style.top=r.top+r.height*.4+"px"
      document.body.append(bit)
      const x=(i-7.5)*14,y=60+(i*37)%58
      const frames=Array.from({length:16},(_,k)=>{
        const t=k/15
        return {transform:'translate('+t*x+'px,'+y*(3.6*t*t-3.75*t)+'px) rotate('+(i*77+t*430)+'deg)',opacity:1-step(t,.55,1)}
      })
      const anim=bit.animate(frames,{duration:570+i%5*42})
      anim.onfinish=anim.oncancel=()=>bit.remove()
    }
  }
  addEventListener("level",({detail})=>{if(detail.by instanceof Element)burst(detail.by)})
  addEventListener("prompt-copied",()=>burst($("#copy")))
})()
