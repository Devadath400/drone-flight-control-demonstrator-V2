import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const lerp = (from, to, amount) => from + (to - from) * amount;

const state = {
  throttle: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  altitude: 0,
  heading: 0,
  activeControl: "ready"
};

const target = {
  throttle: 0,
  yaw: 0,
  pitch: 0,
  roll: 0
};

const keys = new Set();
const motorMix = [
  { id: "M1", name: "Front Left", cw: true },
  { id: "M2", name: "Front Right", cw: false },
  { id: "M3", name: "Rear Right", cw: true },
  { id: "M4", name: "Rear Left", cw: false }
];

const els = {
  scene: document.querySelector("#sceneContainer"),
  leftStick: document.querySelector("#leftStick"),
  rightStick: document.querySelector("#rightStick"),
  leftKnob: document.querySelector("#leftKnob"),
  rightKnob: document.querySelector("#rightKnob"),
  throttleValue: document.querySelector("#throttleValue"),
  yawValue: document.querySelector("#yawValue"),
  pitchValue: document.querySelector("#pitchValue"),
  rollValue: document.querySelector("#rollValue"),
  telemetryThrottle: document.querySelector("#telemetryThrottle"),
  telemetryYaw: document.querySelector("#telemetryYaw"),
  telemetryPitch: document.querySelector("#telemetryPitch"),
  telemetryRoll: document.querySelector("#telemetryRoll"),
  telemetryAltitude: document.querySelector("#telemetryAltitude"),
  telemetryHeading: document.querySelector("#telemetryHeading"),
  headingReadout: document.querySelector("#headingReadout"),
  compassNeedle: document.querySelector("#compassNeedle"),
  altitudeFill: document.querySelector("#altitudeFill"),
  altitudeGauge: document.querySelector("#altitudeGauge"),
  horizonPlane: document.querySelector("#horizonPlane"),
  explanationHeading: document.querySelector("#explanationHeading"),
  explanationBody: document.querySelector("#explanationBody"),
  explanationResult: document.querySelector("#explanationResult"),
  motorIndicators: document.querySelector("#motorIndicators"),
  mixTableBody: document.querySelector("#mixTableBody"),
  resetBtn: document.querySelector("#resetBtn")
};

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b1120, 14, 34);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const defaultCameraPosition = new THREE.Vector3(6.8, 5.0, 8.2);
camera.position.copy(defaultCameraPosition);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(els.scene.clientWidth, els.scene.clientHeight);
renderer.shadowMap.enabled = true;
els.scene.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.8, 0);

const ambient = new THREE.AmbientLight(0xffffff, 0.68);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
keyLight.position.set(4, 8, 5);
keyLight.castShadow = true;
scene.add(keyLight);

const fillLight = new THREE.PointLight(0x38bdf8, 2.2, 16);
fillLight.position.set(-4, 3, -5);
scene.add(fillLight);

const grid = new THREE.GridHelper(18, 18, 0x38bdf8, 0x263244);
grid.position.y = -0.02;
scene.add(grid);

const drone = new THREE.Group();
scene.add(drone);

const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.45, roughness: 0.28 });
const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.4, roughness: 0.38 });
const accentMaterial = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x06283a, metalness: 0.25, roughness: 0.24 });
const motorMaterial = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.25 });
const propMaterial = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.15, roughness: 0.42, transparent: true, opacity: 0.72 });

function createDrone() {
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 0.85), bodyMaterial);
  body.castShadow = true;
  drone.add(body);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16), accentMaterial);
  canopy.scale.set(1.15, 0.36, 0.75);
  canopy.position.set(0.08, 0.26, 0);
  canopy.castShadow = true;
  drone.add(canopy);

  const armGeometry = new THREE.CylinderGeometry(0.055, 0.055, 3.2, 16);
  const armA = new THREE.Mesh(armGeometry, darkMaterial);
  armA.rotation.z = Math.PI / 2;
  armA.rotation.y = Math.PI / 4;
  armA.castShadow = true;
  drone.add(armA);

  const armB = armA.clone();
  armB.rotation.y = -Math.PI / 4;
  drone.add(armB);

  const motorPositions = [
    new THREE.Vector3(-1.35, 0, -1.35),
    new THREE.Vector3(1.35, 0, -1.35),
    new THREE.Vector3(1.35, 0, 1.35),
    new THREE.Vector3(-1.35, 0, 1.35)
  ];

  motorPositions.forEach((position, index) => {
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 32), motorMaterial);
    motor.position.copy(position);
    motor.rotation.x = Math.PI / 2;
    motor.castShadow = true;
    drone.add(motor);

    const prop = new THREE.Group();
    prop.position.set(position.x, 0.16, position.z);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.025, 0.12), propMaterial);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.98), propMaterial);
    bladeA.castShadow = true;
    bladeB.castShadow = true;
    prop.add(bladeA, bladeB);
    prop.userData.index = index;
    propellers.push(prop);
    drone.add(prop);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 24), accentMaterial);
  nose.position.set(0, 0.02, -0.68);
  nose.rotation.x = -Math.PI / 2;
  drone.add(nose);
}

const propellers = [];
createDrone();

const motorCards = [];
const mixCells = {};

function buildMotorIndicators() {
  els.motorIndicators.innerHTML = "";
  motorMix.forEach((motor) => {
    const card = document.createElement("article");
    card.className = "motor-card";
    card.innerHTML = `
      <div class="motor-top"><span>${motor.id}</span><span class="rpm" data-rpm>0</span></div>
      <div class="spinner" data-spinner></div>
      <div class="power-track"><div class="power-fill" data-power></div></div>
    `;
    els.motorIndicators.appendChild(card);
    motorCards.push({
      rpm: card.querySelector("[data-rpm]"),
      spinner: card.querySelector("[data-spinner]"),
      power: card.querySelector("[data-power]")
    });
  });
}

function buildMixTable() {
  const rows = ["Throttle", "Pitch", "Roll", "Yaw"];
  els.mixTableBody.innerHTML = "";
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    const label = document.createElement("td");
    label.textContent = row;
    tr.appendChild(label);
    mixCells[row] = [];
    motorMix.forEach(() => {
      const td = document.createElement("td");
      td.className = "mix-cell neutral";
      td.textContent = "0";
      tr.appendChild(td);
      mixCells[row].push(td);
    });
    els.mixTableBody.appendChild(tr);
  });
}

function setStickFromPoint(stick, clientX, clientY) {
  const rect = stick.getBoundingClientRect();
  const x = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
  const y = clamp(-(((clientY - rect.top) / rect.height) * 2 - 1), -1, 1);

  if (stick.dataset.stick === "left") {
    target.yaw = x;
    target.throttle = clamp((y + 1) / 2, 0, 1);
  } else {
    target.roll = x;
    target.pitch = y;
  }
}

function releaseStick(stick) {
  if (stick.dataset.stick === "left") {
    target.yaw = 0;
  } else {
    target.pitch = 0;
    target.roll = 0;
  }
}

function attachJoystick(stick) {
  let dragging = false;

  stick.addEventListener("pointerdown", (event) => {
    dragging = true;
    stick.setPointerCapture(event.pointerId);
    setStickFromPoint(stick, event.clientX, event.clientY);
  });

  stick.addEventListener("pointermove", (event) => {
    if (dragging) {
      setStickFromPoint(stick, event.clientX, event.clientY);
    }
  });

  stick.addEventListener("pointerup", (event) => {
    dragging = false;
    stick.releasePointerCapture(event.pointerId);
    releaseStick(stick);
  });

  stick.addEventListener("mousedown", (event) => {
    if (event.pointerType) return;
    dragging = true;
    setStickFromPoint(stick, event.clientX, event.clientY);
  });

  window.addEventListener("mousemove", (event) => {
    if (dragging && !event.pointerType) {
      setStickFromPoint(stick, event.clientX, event.clientY);
    }
  });

  window.addEventListener("mouseup", (event) => {
    if (dragging && !event.pointerType) {
      dragging = false;
      releaseStick(stick);
    }
  });
}

function handleKeyboard(delta) {
  const rate = delta * 1.8;
  if (keys.has("KeyW")) target.throttle = clamp(target.throttle + rate * 0.52, 0, 1);
  if (keys.has("KeyS")) target.throttle = clamp(target.throttle - rate * 0.52, 0, 1);

  if (keys.has("KeyA") || keys.has("KeyD")) {
    target.yaw = (keys.has("KeyA") ? -1 : 0) + (keys.has("KeyD") ? 1 : 0);
  }
  if (keys.has("ArrowUp") || keys.has("ArrowDown")) {
    target.pitch = (keys.has("ArrowUp") ? 1 : 0) + (keys.has("ArrowDown") ? -1 : 0);
  }
  if (keys.has("ArrowLeft") || keys.has("ArrowRight")) {
    target.roll = (keys.has("ArrowLeft") ? -1 : 0) + (keys.has("ArrowRight") ? 1 : 0);
  }
}

function resetAll() {
  target.throttle = 0;
  target.yaw = 0;
  target.pitch = 0;
  target.roll = 0;
  state.throttle = 0;
  state.yaw = 0;
  state.pitch = 0;
  state.roll = 0;
  state.altitude = 0;
  state.heading = 0;
  state.activeControl = "ready";
}

function getMotorOutputs() {
  const throttle = state.throttle;
  const pitch = state.pitch;
  const roll = state.roll;
  const yaw = state.yaw;

  const adjustments = [
    -pitch - roll + yaw,
    -pitch + roll - yaw,
    pitch + roll + yaw,
    pitch - roll - yaw
  ];

  return adjustments.map((adjust) => clamp(throttle * 0.72 + 0.18 + adjust * 0.16, 0, 1));
}

function getControlInfluence(control) {
  const values = {
    Throttle: [state.throttle, state.throttle, state.throttle, state.throttle],
    Pitch: [-state.pitch, -state.pitch, state.pitch, state.pitch],
    Roll: [-state.roll, state.roll, state.roll, -state.roll],
    Yaw: [state.yaw, -state.yaw, state.yaw, -state.yaw]
  };
  return values[control];
}

function setMixCell(cell, value) {
  cell.classList.remove("inc", "dec", "neutral");
  if (value > 0.08) {
    cell.classList.add("inc");
    cell.textContent = "+";
  } else if (value < -0.08) {
    cell.classList.add("dec");
    cell.textContent = "-";
  } else {
    cell.classList.add("neutral");
    cell.textContent = "0";
  }
}

function updateMixTable() {
  Object.keys(mixCells).forEach((control) => {
    getControlInfluence(control).forEach((value, index) => setMixCell(mixCells[control][index], value));
  });
}

function chooseActiveControl() {
  const magnitudes = [
    ["throttle", Math.abs(state.throttle) * 0.3],
    ["pitch", Math.abs(state.pitch)],
    ["roll", Math.abs(state.roll)],
    ["yaw", Math.abs(state.yaw)]
  ].sort((a, b) => b[1] - a[1]);

  state.activeControl = magnitudes[0][1] < 0.08 ? "ready" : magnitudes[0][0];
}

function updateExplanation() {
  const direction = {
    ready: ["READY", "Move a stick or use the keyboard to show how each control changes motor thrust and aircraft attitude.", "Result: The quadcopter is holding a neutral attitude."],
    throttle: ["THROTTLE", "All motors increase speed equally.", "Result: The drone gains altitude."],
    pitchForward: ["PITCH FORWARD", "Rear motors increase thrust. Front motors decrease thrust.", "Result: The drone tilts forward and begins moving forward."],
    pitchBack: ["PITCH BACK", "Front motors increase thrust. Rear motors decrease thrust.", "Result: The drone tilts backward and begins moving backward."],
    rollLeft: ["ROLL LEFT", "Right motors increase thrust. Left motors decrease thrust.", "Result: The drone banks left."],
    rollRight: ["ROLL RIGHT", "Left motors increase thrust. Right motors decrease thrust.", "Result: The drone banks right."],
    yawLeft: ["YAW LEFT", "Counter-clockwise motors increase speed. Clockwise motors decrease speed.", "Result: The drone rotates counter-clockwise."],
    yawRight: ["YAW RIGHT", "Clockwise motors increase speed. Counter-clockwise motors decrease speed.", "Result: The drone rotates clockwise."]
  };

  let key = state.activeControl;
  if (key === "pitch") key = state.pitch >= 0 ? "pitchForward" : "pitchBack";
  if (key === "roll") key = state.roll >= 0 ? "rollRight" : "rollLeft";
  if (key === "yaw") key = state.yaw >= 0 ? "yawRight" : "yawLeft";

  const [heading, body, result] = direction[key];
  els.explanationHeading.textContent = heading;
  els.explanationBody.textContent = body;
  els.explanationResult.textContent = result;
}

function updateTelemetry(motorOutputs) {
  const yawDegrees = Math.round(state.yaw * 45);
  const pitchDegrees = Math.round(state.pitch * 24);
  const rollDegrees = Math.round(state.roll * 24);
  const heading = ((state.heading % 360) + 360) % 360;

  els.throttleValue.textContent = `${Math.round(state.throttle * 100)}%`;
  els.yawValue.textContent = state.yaw.toFixed(2);
  els.pitchValue.textContent = state.pitch.toFixed(2);
  els.rollValue.textContent = state.roll.toFixed(2);
  els.telemetryThrottle.textContent = `${Math.round(state.throttle * 100)}%`;
  els.telemetryYaw.textContent = `${yawDegrees}°`;
  els.telemetryPitch.textContent = `${pitchDegrees}°`;
  els.telemetryRoll.textContent = `${rollDegrees}°`;
  els.telemetryAltitude.textContent = `${state.altitude.toFixed(1)} m`;
  els.telemetryHeading.textContent = `${String(Math.round(heading)).padStart(3, "0")}°`;
  els.headingReadout.textContent = `${String(Math.round(heading)).padStart(3, "0")}°`;
  els.compassNeedle.style.transform = `rotate(${heading}deg)`;
  els.altitudeGauge.textContent = `${state.altitude.toFixed(1)} m`;
  els.altitudeFill.style.height = `${clamp(state.altitude / 10, 0, 1) * 100}%`;
  els.horizonPlane.style.transform = `rotate(${-rollDegrees}deg) translateY(${pitchDegrees * 0.45}px)`;

  const leftX = state.yaw * 72;
  const leftY = (0.5 - state.throttle) * 144;
  const rightX = state.roll * 72;
  const rightY = -state.pitch * 72;
  els.leftKnob.style.transform = `translate3d(${leftX}px, ${leftY}px, 0)`;
  els.rightKnob.style.transform = `translate3d(${rightX}px, ${rightY}px, 0)`;

  motorOutputs.forEach((output, index) => {
    const rpm = Math.round(900 + output * 9300);
    motorCards[index].rpm.textContent = rpm;
    motorCards[index].power.style.width = `${Math.round(output * 100)}%`;
    motorCards[index].spinner.style.transform = `rotate(${propellerAngles[index]}rad)`;
  });
}

function updateDrone(delta, motorOutputs) {
  state.heading += state.yaw * delta * 78;
  const targetAltitude = state.throttle * 9.5;
  state.altitude = lerp(state.altitude, targetAltitude, 0.035);

  drone.position.y = 0.4 + state.altitude * 0.22;
  drone.position.x = lerp(drone.position.x, state.roll * 1.25, 0.05);
  drone.position.z = lerp(drone.position.z, -state.pitch * 1.25, 0.05);
  drone.rotation.x = lerp(drone.rotation.x, -state.pitch * 0.42, 0.08);
  drone.rotation.z = lerp(drone.rotation.z, -state.roll * 0.42, 0.08);
  drone.rotation.y = -THREE.MathUtils.degToRad(state.heading);

  motorOutputs.forEach((output, index) => {
    const direction = motorMix[index].cw ? 1 : -1;
    propellerAngles[index] += direction * (0.22 + output * 1.15);
    propellers[index].rotation.y = propellerAngles[index];
  });
}

function resizeRenderer() {
  const width = els.scene.clientWidth;
  const height = els.scene.clientHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

let previous = performance.now();
const propellerAngles = [0, 0, 0, 0];

function animate(now) {
  const delta = Math.min((now - previous) / 1000, 0.05);
  previous = now;

  handleKeyboard(delta);

  state.throttle = lerp(state.throttle, target.throttle, 0.08);
  state.yaw = lerp(state.yaw, target.yaw, 0.16);
  state.pitch = lerp(state.pitch, target.pitch, 0.16);
  state.roll = lerp(state.roll, target.roll, 0.16);

  chooseActiveControl();
  const motorOutputs = getMotorOutputs();
  updateDrone(delta, motorOutputs);
  updateTelemetry(motorOutputs);
  updateMixTable();
  updateExplanation();

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

window.addEventListener("keydown", (event) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "Space") {
    resetAll();
    return;
  }
  if (event.code === "KeyW") target.throttle = clamp(target.throttle + 0.08, 0, 1);
  if (event.code === "KeyS") target.throttle = clamp(target.throttle - 0.08, 0, 1);
  if (event.code === "KeyA") target.yaw = -1;
  if (event.code === "KeyD") target.yaw = 1;
  if (event.code === "ArrowUp") target.pitch = 1;
  if (event.code === "ArrowDown") target.pitch = -1;
  if (event.code === "ArrowLeft") target.roll = -1;
  if (event.code === "ArrowRight") target.roll = 1;
  keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
  if (!keys.has("KeyA") && !keys.has("KeyD")) target.yaw = 0;
  if (!keys.has("ArrowUp") && !keys.has("ArrowDown")) target.pitch = 0;
  if (!keys.has("ArrowLeft") && !keys.has("ArrowRight")) target.roll = 0;
});

els.resetBtn.addEventListener("click", resetAll);
els.scene.addEventListener("dblclick", () => {
  camera.position.copy(defaultCameraPosition);
  controls.target.set(0, 0.8, 0);
  controls.update();
});

attachJoystick(els.leftStick);
attachJoystick(els.rightStick);
buildMotorIndicators();
buildMixTable();
resizeRenderer();
window.addEventListener("resize", resizeRenderer);
requestAnimationFrame(animate);
