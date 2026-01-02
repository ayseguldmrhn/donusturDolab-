// 🎨 Dönüştür Dolabı - pastel arka plan animasyonu (p5.js)

let renkler = ["#f8e8e8", "#fefbf6", "#eec4c4", "#c06c84", "#6c5b7b"];
let toplar = [];
let canvas;

function setup() {
  canvas = createCanvas(windowWidth, windowHeight);
  canvas.position(0, 0);
  canvas.style('z-index', '-2');
  noStroke();
}

function draw() {
  background(255, 240, 245, 50); // pastel pembe ton
  fill(random(200, 255), random(200, 255), random(255), 100);
  ellipse(random(width), random(height), random(10, 40));
}


function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
canvas.style('z-index', '-1');
