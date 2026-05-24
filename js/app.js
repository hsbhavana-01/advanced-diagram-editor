
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas(){
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - 72;
}
resizeCanvas();

window.addEventListener("resize",resizeCanvas);

const GRID = 20;

const camera = {
  x:0,
  y:0,
  zoom:1
};

const nodes = [];
const edges = [];

const undoStack = [];
const redoStack = [];

let currentType = "rect";

let selectedNode = null;

let linkingNode = null;

let isPanning = false;

let offsetX = 0;
let offsetY = 0;

const mouse = {
  x:0,
  y:0
};

canvas.addEventListener("contextmenu",e=>{
  e.preventDefault();
});

function saveState(){

  undoStack.push(
    JSON.stringify({
      nodes,
      edges
    })
  );

  if(undoStack.length > 50){
    undoStack.shift();
  }
}

function undo(){

  if(!undoStack.length) return;

  redoStack.push(
    JSON.stringify({
      nodes,
      edges
    })
  );

  const prev = JSON.parse(
    undoStack.pop()
  );

  nodes.length = 0;
  edges.length = 0;

  prev.nodes.forEach(n=>{
    nodes.push(Object.assign(new Node(),n));
  });

  prev.edges.forEach(e=>{
    edges.push({
      from:nodes.find(n=>n.id===e.from.id),
      to:nodes.find(n=>n.id===e.to.id)
    });
  });
}

function redo(){

  if(!redoStack.length) return;

  undoStack.push(
    JSON.stringify({
      nodes,
      edges
    })
  );

  const next = JSON.parse(
    redoStack.pop()
  );

  nodes.length = 0;
  edges.length = 0;

  next.nodes.forEach(n=>{
    nodes.push(Object.assign(new Node(),n));
  });

  next.edges.forEach(e=>{
    edges.push({
      from:nodes.find(n=>n.id===e.from.id),
      to:nodes.find(n=>n.id===e.to.id)
    });
  });
}

class Node{

  constructor(x=0,y=0,label="",type="rect"){

    this.id = Date.now() + Math.random();

    this.x = x;
    this.y = y;

    this.w = 190;
    this.h = 84;

    this.label = label;

    this.type = type;

    this.scale = 0;
  }

  contains(mx,my){

    return (
      mx > this.x &&
      mx < this.x + this.w &&
      my > this.y &&
      my < this.y + this.h
    );
  }

  connector(){

    return {
      x:this.x + this.w,
      y:this.y + this.h/2
    };
  }

  draw(){

    if(this.scale < 1){
      this.scale += 0.08;
    }

    const cx = this.x + this.w/2;
    const cy = this.y + this.h/2;

    ctx.save();

    ctx.translate(cx,cy);

    ctx.scale(this.scale,this.scale);

    ctx.translate(-cx,-cy);

    ctx.shadowColor = "rgba(99,102,241,.4)";
    ctx.shadowBlur = 20;

    const grad = ctx.createLinearGradient(
      this.x,
      this.y,
      this.x + this.w,
      this.y + this.h
    );

    grad.addColorStop(0,"#1e293b");
    grad.addColorStop(1,"#0f172a");

    ctx.fillStyle = grad;

    if(this.type === "rect"){

      roundRect(
        this.x,
        this.y,
        this.w,
        this.h,
        18
      );

    }else{

      ctx.beginPath();

      ctx.moveTo(this.x + this.w/2,this.y);

      ctx.lineTo(this.x + this.w,this.y + this.h/2);

      ctx.lineTo(this.x + this.w/2,this.y + this.h);

      ctx.lineTo(this.x,this.y + this.h/2);

      ctx.closePath();

      ctx.fill();
    }

    ctx.strokeStyle = "rgba(255,255,255,.08)";
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "600 16px Inter";

    ctx.fillText(
      this.label,
      this.x + 18,
      this.y + 46
    );

    const c = this.connector();

    ctx.beginPath();

    ctx.arc(c.x,c.y,7,0,Math.PI*2);

    ctx.fillStyle = "#8b5cf6";

    ctx.fill();

    ctx.restore();
  }
}

function roundRect(x,y,w,h,r){

  ctx.beginPath();

  ctx.moveTo(x+r,y);

  ctx.arcTo(x+w,y,x+w,y+h,r);

  ctx.arcTo(x+w,y+h,x,y+h,r);

  ctx.arcTo(x,y+h,x,y,r);

  ctx.arcTo(x,y,x+w,y,r);

  ctx.closePath();

  ctx.fill();
}

function snap(v){

  return Math.round(v / GRID) * GRID;
}

function drawGrid(){

  const size = GRID;

  ctx.strokeStyle = "rgba(255,255,255,.03)";

  for(let x=-2000;x<4000;x+=size){

    ctx.beginPath();

    ctx.moveTo(x,-2000);

    ctx.lineTo(x,4000);

    ctx.stroke();
  }

  for(let y=-2000;y<4000;y+=size){

    ctx.beginPath();

    ctx.moveTo(-2000,y);

    ctx.lineTo(4000,y);

    ctx.stroke();
  }
}

function drawEdges(){

  edges.forEach(edge=>{

    const start = edge.from.connector();

    const end = {
      x:edge.to.x,
      y:edge.to.y + edge.to.h/2
    };

    ctx.beginPath();

    ctx.moveTo(start.x,start.y);

    ctx.bezierCurveTo(
      start.x + 80,
      start.y,
      end.x - 80,
      end.y,
      end.x,
      end.y
    );

    ctx.strokeStyle = "#8b5cf6";

    ctx.lineWidth = 3;

    ctx.stroke();
  });

  if(linkingNode){

    const start = linkingNode.connector();

    ctx.beginPath();

    ctx.moveTo(start.x,start.y);

    ctx.bezierCurveTo(
      start.x + 80,
      start.y,
      mouse.x - 80,
      mouse.y,
      mouse.x,
      mouse.y
    );

    ctx.strokeStyle = "rgba(255,255,255,.4)";

    ctx.setLineDash([8,6]);

    ctx.stroke();

    ctx.setLineDash([]);
  }
}

function screenToWorld(x,y){

  return {
    x:(x - camera.x) / camera.zoom,
    y:(y - camera.y) / camera.zoom
  };
}

function render(){

  ctx.clearRect(0,0,canvas.width,canvas.height);

  ctx.save();

  ctx.translate(camera.x,camera.y);

  ctx.scale(camera.zoom,camera.zoom);

  drawGrid();

  drawEdges();

  nodes.forEach(node=>{
    node.draw();
  });

  ctx.restore();

  requestAnimationFrame(render);
}

render();

canvas.addEventListener("mousedown",(e)=>{

  const rect = canvas.getBoundingClientRect();

  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  const world = screenToWorld(sx,sy);

  mouse.x = world.x;
  mouse.y = world.y;

  if(e.button === 2){

    isPanning = true;

    return;
  }

  for(let node of nodes){

    const c = node.connector();

    const dist = Math.hypot(
      world.x - c.x,
      world.y - c.y
    );

    if(dist < 12){

      linkingNode = node;

      return;
    }

    if(node.contains(world.x,world.y)){

      selectedNode = node;

      offsetX = world.x - node.x;
      offsetY = world.y - node.y;

      saveState();

      return;
    }
  }

  saveState();

  nodes.push(
    new Node(
      snap(world.x - 95),
      snap(world.y - 42),
      currentType === "diamond"
        ? "Decision"
        : "Service",
      currentType
    )
  );
});

canvas.addEventListener("mousemove",(e)=>{

  const rect = canvas.getBoundingClientRect();

  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  const world = screenToWorld(sx,sy);

  mouse.x = world.x;
  mouse.y = world.y;

  if(isPanning){

    camera.x += e.movementX;
    camera.y += e.movementY;
  }

  if(selectedNode){

    selectedNode.x = snap(world.x - offsetX);
    selectedNode.y = snap(world.y - offsetY);
  }
});

canvas.addEventListener("mouseup",(e)=>{

  const rect = canvas.getBoundingClientRect();

  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  const world = screenToWorld(sx,sy);

  if(linkingNode){

    for(let node of nodes){

      if(node !== linkingNode &&
         node.contains(world.x,world.y)){

        saveState();

        edges.push({
          from:linkingNode,
          to:node
        });
      }
    }
  }

  selectedNode = null;

  linkingNode = null;

  isPanning = false;
});

canvas.addEventListener("dblclick",(e)=>{

  const rect = canvas.getBoundingClientRect();

  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  const world = screenToWorld(sx,sy);

  for(let node of nodes){

    if(node.contains(world.x,world.y)){

      saveState();

      const value = prompt(
        "Rename Node",
        node.label
      );

      if(value && value.trim()){

        node.label = value.trim();
      }
    }
  }
});

canvas.addEventListener("wheel",(e)=>{

  e.preventDefault();

  const zoomAmount = -e.deltaY * 0.001;

  camera.zoom += zoomAmount;

  camera.zoom = Math.max(
    0.3,
    Math.min(3,camera.zoom)
  );
});

window.addEventListener("keydown",(e)=>{

  if(e.ctrlKey && e.key === "z"){
    undo();
  }

  if(e.ctrlKey && e.key === "y"){
    redo();
  }
});

document.getElementById("rectBtn")
.addEventListener("click",()=>{

  currentType = "rect";
});

document.getElementById("diamondBtn")
.addEventListener("click",()=>{

  currentType = "diamond";
});

document.getElementById("undoBtn")
.addEventListener("click",undo);

document.getElementById("redoBtn")
.addEventListener("click",redo);

document.getElementById("clearBtn")
.addEventListener("click",()=>{

  saveState();

  nodes.length = 0;
  edges.length = 0;
});

document.getElementById("exportBtn")
.addEventListener("click",()=>{

  const link = document.createElement("a");

  link.download = "diagram.png";

  link.href = canvas.toDataURL();

  link.click();

  const toast = document.getElementById("toast");

  toast.classList.add("show");

  setTimeout(()=>{
    toast.classList.remove("show");
  },2000);
});
