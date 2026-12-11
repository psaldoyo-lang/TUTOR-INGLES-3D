import * as THREE from 'three';

// ==========================================
// 1. CONFIGURACIÓN Y ESTADO
// ==========================================
const STORAGE_KEY = 'gemini_english_tutor_key';
let apiKey = localStorage.getItem(STORAGE_KEY) || '';
let isRecording = false;
let lastTutorSegments = [];
let currentEmotion = 'HAPPY';
let isSpeaking = false;
let mouthOpenAmount = 0;
let conversationHistory = [];

// Elementos del DOM
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const tutorTextEl = document.getElementById('tutor-text');
const correctionBox = document.getElementById('correction-box');
const userTranscriptEl = document.getElementById('user-transcript');
const btnMic = document.getElementById('btn-mic');
const btnReplay = document.getElementById('btn-replay');
const btnConfig = document.getElementById('btn-config');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnSaveKey = document.getElementById('btn-save-key');
const apiModal = document.getElementById('api-modal');
const apiKeyInput = document.getElementById('api-key-input');
const personalitySelect = document.getElementById('personality-select');

if (apiKey) apiKeyInput.value = apiKey;

function setStatus(text, colorClass = 'bg-emerald-400') {
  statusText.textContent = text;
  statusDot.className = `w-2.5 h-2.5 rounded-full ${colorClass}`;
}

// ==========================================
// 2. ESCENA 3D (THREE.JS) - TUTOR EXPRESIVO
// ==========================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.35, 3.3);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// Iluminación
const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.4);
dirLight.position.set(2, 4, 3);
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x6366f1, 0.9);
rimLight.position.set(-2, 2, -2);
scene.add(rimLight);

// Personaje 3D estilizado (ligero para celular a 60 FPS)
const character = new THREE.Group();
character.position.y = -0.35;
scene.add(character);

const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4f46e5, roughness: 0.4, metalness: 0.1 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.5 });

const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 8, 16), bodyMat);
torso.position.y = 0.75;
character.add(torso);

const headGroup = new THREE.Group();
headGroup.position.y = 1.65;
character.add(headGroup);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 32), skinMat);
head.scale.set(1, 1.05, 0.95);
headGroup.add(head);

const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), darkMat);
leftEye.position.set(-0.18, 0.08, 0.45);
headGroup.add(leftEye);

const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), darkMat);
rightEye.position.set(0.18, 0.08, 0.45);
headGroup.add(rightEye);

const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.04), darkMat);
leftBrow.position.set(-0.18, 0.22, 0.46);
headGroup.add(leftBrow);

const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.04), darkMat);
rightBrow.position.set(0.18, 0.22, 0.46);
headGroup.add(rightBrow);

const mouthGroup = new THREE.Group();
mouthGroup.position.set(0, -0.15, 0.46);
headGroup.add(mouthGroup);

const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), mouthMat);
mouth.scale.set(1.2, 0.25, 0.5);
mouthGroup.add(mouth);

const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.45, 6, 12), skinMat);
leftArm.position.set(-0.56, 0.82, 0.05);
leftArm.rotation.z = 0.25;
character.add(leftArm);

const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.45, 6, 12), skinMat);
rightArm.position.set(0.56, 0.82, 0.05);
rightArm.rotation.z = -0.25;
character.add(rightArm);

const clock = new THREE.Clock();
let nextBlinkTime = 2.0;

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  character.position.y = -0.35 + Math.sin(elapsed * 2.2) * 0.03;
  torso.rotation.z = Math.sin(elapsed * 1.5) * 0.02;

  if (elapsed > nextBlinkTime) {
    const blinkPhase = (elapsed - nextBlinkTime) / 0.14;
    if (blinkPhase < 1) {
      const scaleY = Math.max(0.08, Math.abs(Math.cos(blinkPhase * Math.PI)));
      leftEye.scale.y = scaleY;
      rightEye.scale.y = scaleY;
    } else {
      leftEye.scale.y = 1;
      rightEye.scale.y = 1;
      nextBlinkTime = elapsed + 2.5 + Math.random() * 2.5;
    }
  }

  let targetBrowTilt = 0;
  let targetBrowY = 0.22;
  if (currentEmotion === 'SURPRISED') {
    targetBrowY = 0.29;
    targetBrowTilt = 0.18;
  } else if (currentEmotion === 'LAUGH') {
    targetBrowY = 0.25;
    headGroup.rotation.z = Math.sin(elapsed * 18) * 0.07;
  } else if (currentEmotion === 'THINKING') {
    targetBrowTilt = -0.22;
    headGroup.rotation.z = -0.14;
  } else {
    headGroup.rotation.z *= 0.9;
  }

  leftBrow.position.y += (targetBrowY - leftBrow.position.y) * 0.15;
  rightBrow.position.y += (targetBrowY - rightBrow.position.y) * 0.15;
  leftBrow.rotation.z += (targetBrowTilt - leftBrow.rotation.z) * 0.15;
  rightBrow.rotation.z += (-targetBrowTilt - rightBrow.rotation.z) * 0.15;

  if (isSpeaking) {
    mouthOpenAmount = 0.35 + Math.abs(Math.sin(elapsed * 16)) * 0.75;
    headGroup.rotation.x = Math.sin(elapsed * 8) * 0.08;
    headGroup.rotation.y = Math.cos(elapsed * 5) * 0.12;
    rightArm.rotation.z = -0.5 + Math.sin(elapsed * 7) * 0.25;
  } else {
    mouthOpenAmount *= 0.8;
    headGroup.rotation.x *= 0.9;
    headGroup.rotation.y = Math.sin(elapsed * 1.2) * 0.08;
    rightArm.rotation.z += (-0.25 - rightArm.rotation.z) * 0.1;
  }

  mouth.scale.y = Math.max(0.18, mouthOpenAmount);
  mouth.scale.x = currentEmotion === 'LAUGH' ? 1.55 : 1.2;

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==========================================
// 3. VOZ BILINGÜE (ESPAÑOL + INGLÉS EN CADENA)
// ==========================================
function speakSegments(segments) {
  if (!('speechSynthesis' in window) || !segments.length) return;
  window.speechSynthesis.cancel();
  lastTutorSegments = segments;

  const voices = window.speechSynthesis.getVoices();
  const enVoice = voices.find(v => v.lang.startsWith('en-US')) || voices.find(v => v.lang.startsWith('en'));
  const esVoice = voices.find(v => v.lang.startsWith('es-MX') || v.lang.startsWith('es-US') || v.lang.startsWith('es-PE')) || voices.find(v => v.lang.startsWith('es'));

  let index = 0;

  function playNext() {
    if (index >= segments.length) {
      isSpeaking = false;
      setStatus('Tu turno (toca el micrófono)', 'bg-emerald-400');
      return;
    }

    const seg = segments[index];
    index++;

    const utterance = new SpeechSynthesisUtterance(seg.text);
    const isSpanish = seg.lang === 'es';
    utterance.lang = isSpanish ? 'es-ES' : 'en-US';
    utterance.rate = isSpanish ? 1.05 : 0.94;
    utterance.pitch = personalitySelect.value === 'funny' ? 1.12 : 1.0;

    if (isSpanish && esVoice) utterance.voice = esVoice;
    if (!isSpanish && enVoice) utterance.voice = enVoice;

    utterance.onstart = () => {
      isSpeaking = true;
      setStatus(isSpanish ? 'Explicando...' : 'Hablando en inglés...', 'bg-indigo-400');
    };
    utterance.onend = () => playNext();
    utterance.onerror = () => playNext();

    window.speechSynthesis.speak(utterance);
  }

  playNext();
}

function parseBilingualSegments(rawText) {
  // Extrae bloques [ES] ... y [EN] ...
  const regex = /\[(ES|EN)\]\s*([^\[]+)/gi;
  const segments = [];
  let match;

  while ((match = regex.exec(rawText)) !== null) {
    const lang = match[1].toLowerCase();
    const text = match[2].trim();
    if (text) segments.push({ lang, text });
  }

  // Si el modelo no usó etiquetas [ES]/[EN], lo lee en inglés por defecto
  if (segments.length === 0 && rawText.trim()) {
    segments.push({ lang: 'en', text: rawText.trim() });
  }

  return segments;
}

// ==========================================
// 4. RECONOCIMIENTO DE VOZ (MICRÓFONO)
// ==========================================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isRecording = true;
    btnMic.classList.add('recording');
    setStatus('Te escucho (habla en inglés)...', 'bg-rose-500');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    userTranscriptEl.textContent = `Tú dijiste: "${transcript}"`;
    sendToGemini(transcript);
  };

  recognition.onerror = (event) => {
    console.error('Speech error:', event.error);
    setStatus('No te escuché bien, intenta de nuevo', 'bg-amber-400');
  };

  recognition.onend = () => {
    isRecording = false;
    btnMic.classList.remove('recording');
    if (!isSpeaking) setStatus('Listo para hablar', 'bg-emerald-400');
  };
} else {
  setStatus('Usa Chrome/Edge para micrófono', 'bg-amber-400');
}

btnMic.addEventListener('click', () => {
  if (!apiKey) {
    apiModal.classList.remove('hidden');
    return;
  }
  if (!recognition) {
    alert('Tu navegador no soporta reconocimiento de voz nativo. Prueba en Google Chrome o Safari.');
    return;
  }
  if (isRecording) {
    recognition.stop();
  } else {
    window.speechSynthesis.cancel();
    recognition.start();
  }
});

btnReplay.addEventListener('click', () => {
  if (lastTutorSegments.length) speakSegments(lastTutorSegments);
});

// ==========================================
// 5. CEREBRO PROFESOR BILINGÜE (GEMINI API)
// ==========================================
function getSystemPrompt() {
  const mode = personalitySelect.value;
  let tone = '';

  if (mode === 'funny') {
    tone = 'Eres un profesor de inglés súper carismático, gracioso y expresivo (como el pájaro divertido de Duolingo/TikTok). Si el alumno comete un error, reacciona con humor y sorpresa, cuestiónalo en español ("¡Oye, alto ahí! Dijiste..."), dile cómo debe decirlo y pronunciarlo en inglés, y pídele que lo repita.';
  } else if (mode === 'chill') {
    tone = 'Eres un profesor de inglés paciente, cercano y motivador. Corrige con cariño en español, muestra la forma natural en inglés y hazle repetir.';
  } else {
    tone = 'Eres un coach de inglés directo y exigente. Señala de inmediato qué sonó poco natural o incorrecto en español, da la versión correcta en inglés y pide que la repita.';
  }

  return `${tone}

REGLAS ESTRICTAS DE FORMATO:
1. Empieza SIEMPRE con una emoción: [HAPPY], [LAUGH], [SURPRISED] o [THINKING].
2. Divide TODO lo que vas a decir en voz alta usando etiquetas [ES] para español y [EN] para inglés, para que el sintetizador de voz cambie de idioma automáticamente.
3. Sé breve y dinámico (máximo 3 frases cortas en total).
4. Si hubo error o algo mejorable, agrega al final una línea "Tip: ..." con la pronunciación aproximada o regla clave.

EJEMPLO SI EL ALUMNO DICE "Yesterday I go to work":
[SURPRISED] [ES] ¡Alto ahí! Dijiste "I go", pero "yesterday" es ayer, va en pasado. Tienes que decirlo así: [EN] Yesterday, I went to work. [ES] A ver, repítelo tú.
Tip: Pronuncia "went" (uent). Correcto: "Yesterday, I went to work."

EJEMPLO SI EL ALUMNO RESPONDE BIEN:
[HAPPY] [EN] Nice job! That sounded super natural. [ES] Ahora dime: [EN] What are you going to do tonight?`;
}

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-flash',

];

async function callGeminiWithFallback(contentsPayload) {
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: getSystemPrompt() }] },
            contents: contentsPayload,
            generationConfig: { temperature: 0.7, maxOutputTokens: 120 }
          })
        }
      );

      const data = await response.json();
      if (response.ok) {
        return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }

      lastError = new Error(data.error?.message || `Error con ${model}`);
      if (response.status !== 429 && response.status !== 503 && response.status !== 404) {
        throw lastError;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Todos los modelos están ocupados');
}

async function sendToGemini(userText) {
  currentEmotion = 'THINKING';
  setStatus('Analizando tu inglés...', 'bg-amber-400');

  const updatedHistory = [
    ...conversationHistory,
    { role: 'user', parts: [{ text: userText }] }
  ].slice(-6);

  try {
    const rawReply =
      (await callGeminiWithFallback(updatedHistory)) ||
      '[HAPPY] [ES] ¡Buen intento! Dime de nuevo: [EN] What did you do yesterday?';

    const tagMatch = rawReply.match(/^\[(HAPPY|LAUGH|SURPRISED|THINKING)\]\s*/i);
    currentEmotion = tagMatch ? tagMatch[1].toUpperCase() : 'HAPPY';

    const cleanReply = rawReply
      .replace(/^\[(HAPPY|LAUGH|SURPRISED|THINKING)\]\s*/i, '')
      .trim();

    const parts = cleanReply.split(/\n?Tip:\s*/i);
    let spokenWithTags = parts[0].trim();
    const tipPart = parts[1] ? parts[1].trim() : '';

    let displaySpoken = spokenWithTags.replace(/\[(ES|EN)\]\s*/gi, '').trim();

    // Evita que quede en "¡¿" o vacío si la respuesta se cortó
    if (displaySpoken.length < 4) {
      spokenWithTags = '[ES] ¡Inténtalo otra vez un poco más claro! [EN] Try saying that again.';
      displaySpoken = '¡Inténtalo otra vez un poco más claro! Try saying that again.';
    }

    conversationHistory = [
      ...updatedHistory,
      { role: 'model', parts: [{ text: rawReply }] }
    ].slice(-6);

    tutorTextEl.textContent = displaySpoken;

    if (tipPart) {
      correctionBox.textContent = `💡 ${tipPart}`;
      correctionBox.classList.remove('hidden');
    } else {
      correctionBox.classList.add('hidden');
    }

    const segments = parseBilingualSegments(spokenWithTags);
    speakSegments(segments);
  } catch (err) {
    console.error(err);
    currentEmotion = 'SURPRISED';
    setStatus('Servidor ocupado, intenta de nuevo', 'bg-amber-400');
    tutorTextEl.textContent = `Oops! ${err.message}`;
  }
}s

// ==========================================
// 6. MODAL DE API KEY Y SALUDO INICIAL
// ==========================================
btnConfig.addEventListener('click', () => {
  apiKeyInput.value = apiKey;
  apiModal.classList.remove('hidden');
});

btnCloseModal.addEventListener('click', () => {
  apiModal.classList.add('hidden');
});

btnSaveKey.addEventListener('click', () => {
  const val = apiKeyInput.value.trim();
  if (!val) return;
  apiKey = val;
  localStorage.setItem(STORAGE_KEY, apiKey);
  apiModal.classList.add('hidden');
  conversationHistory = [];
  setStatus('API Key guardada', 'bg-emerald-400');

  const welcome = '[ES] ¡Listo! Vamos a practicar. Cuéntame en inglés: [EN] What did you do yesterday?';
  tutorTextEl.textContent = welcome.replace(/\[(ES|EN)\]\s*/gi, '');
  speakSegments(parseBilingualSegments(welcome));
});

window.addEventListener('DOMContentLoaded', () => {
  if (!apiKey) {
    setStatus('Configura tu API Key', 'bg-amber-400');
  }
});