let cam;
let faceMesh;
let faces = [];

let photos = [];
let tiles = [];

let cols = 5;
let rows =6;
let gap = 0; 

let faceArea = {
  x: 170,
  y: 120,
  w: 260,
  h: 320
};

let targetFace = {
  x: 300,
  y: 300,
  w: 260,
  h: 320
};

function preload() {
  photos.push(loadImage("1.jpg"));
  photos.push(loadImage("2.jpg"));
  photos.push(loadImage("3.jpg"));
  photos.push(loadImage("4.jpg"));
}

function setup() {
  createCanvas(600, 600);

  cam = createCapture(VIDEO);
  cam.size(320, 240); 
  cam.hide();

  // FaceMesh
  let options = {
    maxFaces: 1,
    refineLandmarks: false,
    flipHorizontal: true
  };

  faceMesh = ml5.faceMesh(options, modelReady);
  faceMesh.detectStart(cam, gotFaces);

  generateTiles();
}

function modelReady() {
  console.log("FaceMesh loaded");
}

function gotFaces(results) {
  faces = results;
}

function draw() {
  background(230);

  push();
  translate(width, 0);
  scale(-1, 1);
  image(cam, 0, 0, width, height);
  pop();

  updateFaceTracking();

  faceArea.x = lerp(faceArea.x, targetFace.x - targetFace.w / 2, 0.18);
  faceArea.y = lerp(faceArea.y, targetFace.y - targetFace.h / 2, 0.18);
  faceArea.w = lerp(faceArea.w, targetFace.w, 0.18);
  faceArea.h = lerp(faceArea.h, targetFace.h, 0.18);

  updateTileRepel();
  
  if (frameCount % 20 === 0) {
    randomizeSomeTiles();
  }

  drawTiles();
}

function updateFaceTracking() {
  if (faces.length > 0) {
    let face = faces[0];
    let points = face.keypoints;

    if (points && points.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (let p of points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }

      let faceCenterX_cam = (minX + maxX) / 2;
      let faceCenterY_cam = (minY + maxY) / 2;
      let faceW_cam = maxX - minX;
      let faceH_cam = maxY - minY;

      let mappedX = map(faceCenterX_cam, 0, cam.width, 0, width);
      let mappedY = map(faceCenterY_cam, 0, cam.height, 0, height);

      let mappedW = map(faceW_cam, 0, cam.width, 0, width) * 1.15;
      let mappedH = map(faceH_cam, 0, cam.height, 0, height) * 1.3;

      targetFace.x = mappedX;
      targetFace.y = mappedY;
      targetFace.w = constrain(mappedW, 180, 320);
      targetFace.h = constrain(mappedH, 220, 380);
    }
  }
}

function generateTiles() {
  tiles = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push({
        col: c,
        row: r,
        type: random() < 0.55 ? "cam" : "photo",
        photoIndex: floor(random(photos.length)),
        camOffsetX: random(-20, 20),
        camOffsetY: random(-20, 20),
        jitterX: random(-3, 3),
        jitterY: random(-3, 3),
        offsetX: 0,
        offsetY: 0
      });
    }
  }
}

function randomizeSomeTiles() {
  for (let t of tiles) {
    if (random() < 0.18) {
      t.type = random() < 0.55 ? "cam" : "photo";
      t.photoIndex = floor(random(photos.length));
      t.camOffsetX = random(-20, 20);
      t.camOffsetY = random(-20, 20);
      t.jitterX = random(-3, 3);
      t.jitterY = random(-3, 3);
    }
  }
}

function drawTiles() {
  let tileW = faceArea.w / cols;
  let tileH = faceArea.h / rows;

  for (let t of tiles) {
    let x = faceArea.x + t.col * tileW;
    let y = faceArea.y + t.row * tileH;

    let cx = x + tileW / 2;
    let cy = y + tileH / 2;

    let dx = (cx - (faceArea.x + faceArea.w / 2)) / (faceArea.w / 2);
    let dy = (cy - (faceArea.y + faceArea.h / 2)) / (faceArea.h / 2);

    let insideOval = dx * dx + dy * dy < 0.95;
    if (!insideOval) continue;

    let drawX = x + t.jitterX + t.offsetX;
    let drawY = y + t.jitterY + t.offsetY;
    let drawW = tileW;
    let drawH = tileH;

    if (t.type === "photo") {
      image(photos[t.photoIndex], drawX, drawY, drawW, drawH);
    } else {
      drawCameraTile(drawX, drawY, drawW, drawH, t);
    }
  }
}

function drawCameraTile(drawX, drawY, drawW, drawH, t) {

  let relX = map(drawX, faceArea.x, faceArea.x + faceArea.w, 0.32, 0.68);
  let relY = map(drawY, faceArea.y, faceArea.y + faceArea.h, 0.18, 0.82);

  let srcX = cam.width * relX + t.camOffsetX;
  let srcY = cam.height * relY + t.camOffsetY;

  let srcW = 42;
  let srcH = 54;

  srcX = constrain(srcX, 0, cam.width - srcW);
  srcY = constrain(srcY, 0, cam.height - srcH);

  let mirroredX = cam.width - srcX - srcW;

  copy(cam, mirroredX, srcY, srcW, srcH, drawX, drawY, drawW, drawH);
}

function updateTileRepel() {
  let tileW = faceArea.w / cols;
  let tileH = faceArea.h / rows;

  for (let t of tiles) {
    let baseX = faceArea.x + t.col * tileW + tileW / 2;
    let baseY = faceArea.y + t.row * tileH + tileH / 2;

    let d = dist(mouseX, mouseY, baseX, baseY);

    let repelRadius = 120;  
    let maxPush = 100;    

    if (d < repelRadius) {
      let angle = atan2(baseY - mouseY, baseX - mouseX);
      let force = map(d, 0, repelRadius, maxPush, 0);

      let targetOffsetX = cos(angle) * force;
      let targetOffsetY = sin(angle) * force;

      t.offsetX = lerp(t.offsetX, targetOffsetX, 0.2);
      t.offsetY = lerp(t.offsetY, targetOffsetY, 0.2);
    } else {
      t.offsetX = lerp(t.offsetX, 0, 0.12);
      t.offsetY = lerp(t.offsetY, 0, 0.12);
    }
  }
}