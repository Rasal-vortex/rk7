const STORAGE_KEY = "rk7:assistant:history:v1";
const MAX_HISTORY = 200;
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CONTEXT = 20;
const MAX_TEXT_LENGTH = 4000;
const voiceActiveStates = new Set(["connecting", "listening", "processing", "speaking"]);

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function readHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - RETENTION_MS;
    const kept = parsed.filter((item) => item && ["user", "model"].includes(item.role) && typeof item.content === "string" &&
      Number.isFinite(item.timestamp) && item.timestamp >= cutoff)
      .map((item) => ({ id: String(item.id || makeId()), role: item.role, content: item.content.slice(0, MAX_TEXT_LENGTH), timestamp: item.timestamp, type: item.type === "voice" ? "voice" : "text" }))
      .slice(-MAX_HISTORY);
    if (kept.length !== parsed.length) persist(kept);
    return kept;
  } catch { return []; }
}
function persist(messages) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_HISTORY))); } catch { /* memory-only mode */ } }
function message(role, content, type = "text") { return { id: makeId(), role, content, type, timestamp: Date.now() }; }

function resample(input, inputRate, targetRate = 16000) {
  if (inputRate === targetRate) return input;
  if (!input.length || inputRate <= 0 || targetRate <= 0) return new Float32Array();
  const ratio = inputRate / targetRate;
  const output = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < output.length; i += 1) {
    const position = i * ratio;
    const start = Math.floor(position);
    if (ratio < 1) {
      const next = Math.min(start + 1, input.length - 1);
      output[i] = input[start] + (input[next] - input[start]) * (position - start);
    } else {
      const end = Math.min(Math.floor((i + 1) * ratio), input.length);
      let sum = 0;
      for (let j = start; j < end; j += 1) sum += input[j];
      output[i] = sum / Math.max(1, end - start);
    }
  }
  return output;
}
function encodePcm16(samples) {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function decodePcm16(base64) {
  const binary = atob(base64);
  if (binary.length % 2) throw new Error("Invalid PCM16 frame");
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(bytes.length / 2);
  for (let i = 0; i < samples.length; i += 1) samples[i] = view.getInt16(i * 2, true) / 32768;
  return samples;
}
function appendFragment(current, fragment) {
  if (!fragment) return current;
  if (!current) return fragment;
  if (fragment.startsWith(current)) return fragment;
  if (current.endsWith(fragment)) return current;
  return current + fragment;
}

export class ChatbotEngine {
  constructor() {
    this.messages = readHistory();
    this.listeners = new Set();
    this.textPending = false;
    this.voiceState = "idle";
    this.textError = null;
    this.voiceError = null;
    this.controller = null;
    this.textGeneration = 0;
    this.voiceGeneration = 0;
    this.socket = null;
    this.inputContext = null;
    this.playbackContext = null;
    this.stream = null;
    this.source = null;
    this.processor = null;
    this.silentGain = null;
    this.currentPlayback = null;
    this.audioQueue = [];
    this.queuedAudioSamples = 0;
    this.inputTranscript = "";
    this.outputTranscript = "";
    this.outputFallback = "";
    this.flushTimer = null;
    this.sessionTimer = null;
    this.setupReady = false;
    this.closed = false;
  }
  getSnapshot = () => ({
    messages: this.messages, textPending: this.textPending, voiceState: this.voiceState,
    textError: this.textError, voiceError: this.voiceError,
    canSendText: !this.textPending && !voiceActiveStates.has(this.voiceState),
    canStartVoice: !this.textPending && !voiceActiveStates.has(this.voiceState),
  });
  subscribe = (listener) => {
    // React StrictMode replays effect cleanup/setup in development. A fresh
    // subscription means the mounted UI owns this engine again after cleanup.
    if (this.closed) this.closed = false;
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  emit() { if (!this.closed) for (const listener of this.listeners) listener(); }
  setVoiceState(state) { this.voiceState = state; this.emit(); }
  addMessage(role, content, type = "text") {
    const clean = content.trim();
    if (!clean) return;
    this.messages = [...this.messages, message(role, clean, type)].slice(-MAX_HISTORY);
    persist(this.messages); this.emit();
  }
  async sendText(raw) {
    const text = String(raw || "").trim();
    if (!text || text.length > MAX_TEXT_LENGTH || this.textPending || voiceActiveStates.has(this.voiceState) || this.closed) return false;
    this.textError = null;
    const requestId = makeId();
    const generation = ++this.textGeneration;
    const history = this.messages.slice(-MAX_CONTEXT).map(({ role, content }) => ({ role, content }));
    this.addMessage("user", text);
    this.textPending = true;
    this.controller = new AbortController();
    this.emit();
    try {
      const response = await fetch("/api/chatbot/text", {
        method: "POST", signal: this.controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestId, message: text, history }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.text !== "string" || !data.text.trim()) {
        const code = data?.error?.code || "PROVIDER_UNAVAILABLE";
        throw new Error(code);
      }
      if (generation === this.textGeneration && !this.closed) this.addMessage("model", data.text);
      return true;
    } catch (error) {
      if (generation !== this.textGeneration || this.closed || error?.name === "AbortError") return false;
      this.textError = error?.message === "CONFIG_MISSING" ? "RK7 Assistant is not configured yet." : "RK7 Assistant could not answer just now. Please try again.";
      return false;
    } finally {
      if (generation === this.textGeneration && !this.closed) { this.textPending = false; this.controller = null; this.emit(); }
    }
  }
  async startVoice() {
    if (this.textPending || voiceActiveStates.has(this.voiceState) || this.closed) return false;
    this.voiceError = null;
    const generation = ++this.voiceGeneration;
    this.setupReady = false;
    this.inputTranscript = ""; this.outputTranscript = ""; this.outputFallback = "";
    this.setVoiceState("connecting");
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor || !navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      this.voiceError = "Voice needs a supported browser on a secure connection. Text chat is still available.";
      this.setVoiceState("error"); return false;
    }
    try {
      // Create/resume both contexts synchronously from this microphone click before awaiting permission/network.
      this.inputContext = new AudioContextConstructor();
      this.playbackContext = new AudioContextConstructor();
      await Promise.all([this.inputContext.resume(), this.playbackContext.resume()]);
      const permission = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (generation !== this.voiceGeneration || this.closed) { permission.getTracks().forEach((track) => track.stop()); return false; }
      this.stream = permission;
      const endpoint = new URL("/api/chatbot/live", window.location.origin);
      endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(endpoint.toString());
      this.socket = socket;
      this.sessionTimer = setTimeout(() => this.failVoice("Voice session ended. Start again to continue."), 5 * 60_000);
      socket.onopen = () => {
        if (generation !== this.voiceGeneration || this.closed) { socket.close(); return; }
        const history = this.messages.slice(-MAX_CONTEXT).map(({ role, content }) => ({ role, content }));
        socket.send(JSON.stringify({ type: "start", sessionId: makeId(), history }));
      };
      socket.onmessage = (event) => {
        if (generation !== this.voiceGeneration || this.closed) return;
        let data;
        try { data = JSON.parse(typeof event.data === "string" ? event.data : ""); }
        catch { this.failVoice("Voice returned an invalid response."); return; }
        if (data.setupComplete) { this.setupReady = true; this.beginCapture(generation); this.setVoiceState("listening"); return; }
        if (data.error) { this.failVoice(data.error.message || "Voice is temporarily unavailable."); return; }
        this.handleLiveEvent(data, generation);
      };
      socket.onerror = () => { if (generation === this.voiceGeneration) this.failVoice("Voice connection failed. Text chat is still available."); };
      socket.onclose = () => { if (generation === this.voiceGeneration && !this.closed && voiceActiveStates.has(this.voiceState)) this.failVoice("Voice connection closed. Start again to continue."); };
      return true;
    } catch (error) {
      if (generation === this.voiceGeneration) {
        this.voiceError = error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError"
          ? "Microphone permission was denied. Text chat is still available."
          : "Could not start voice. Check microphone access and try again.";
        this.cleanupVoice();
        this.setVoiceState("error");
      }
      return false;
    }
  }
  beginCapture(generation) {
    if (generation !== this.voiceGeneration || !this.setupReady || !this.stream || !this.inputContext || this.source) return;
    try {
      this.source = this.inputContext.createMediaStreamSource(this.stream);
      this.processor = this.inputContext.createScriptProcessor(4096, 1, 1);
      this.silentGain = this.inputContext.createGain();
      this.silentGain.gain.value = 0;
      this.source.connect(this.processor);
      this.processor.connect(this.silentGain);
      this.silentGain.connect(this.inputContext.destination);
      this.processor.onaudioprocess = (event) => {
        const socket = this.socket;
        if (generation !== this.voiceGeneration || !this.setupReady || !socket || socket.readyState !== WebSocket.OPEN) return;
        if (socket.bufferedAmount > 1_000_000) { this.failVoice("Voice connection is too busy. Please restart."); return; }
        const samples = resample(event.inputBuffer.getChannelData(0), this.inputContext.sampleRate, 16000);
        if (!samples.length) return;
        socket.send(JSON.stringify({ realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: encodePcm16(samples) } } }));
      };
    } catch { this.failVoice("Microphone audio could not be started. Text chat is still available."); }
  }
  handleLiveEvent(data, generation) {
    const content = data.serverContent;
    if (!content) return;
    if (content.interrupted) {
      this.audioQueue = [];
      this.queuedAudioSamples = 0;
      try { this.currentPlayback?.stop(); } catch { /* already ended */ }
      this.currentPlayback = null;
      this.setVoiceState("listening");
    }
    if (content.inputTranscription?.text) this.inputTranscript = appendFragment(this.inputTranscript, content.inputTranscription.text);
    if (content.outputTranscription?.text) this.outputTranscript = appendFragment(this.outputTranscript, content.outputTranscription.text);
    for (const part of content.modelTurn?.parts || []) {
      if (part.text) this.outputFallback = appendFragment(this.outputFallback, part.text);
      const inline = part.inlineData || part.inline_data;
      if (inline?.data) {
        const mime = String(inline.mimeType || inline.mime_type || "").toLowerCase();
        const rate = Number(mime.match(/rate=(\d+)/)?.[1] || 24000);
        if (!mime.startsWith("audio/pcm") || rate !== 24000) { this.failVoice("Voice returned an unsupported audio format."); return; }
        try {
          const samples = decodePcm16(inline.data);
          if (this.queuedAudioSamples + samples.length > 24_000 * 30) { this.failVoice("Voice audio queue exceeded its safety limit."); return; }
          this.audioQueue.push(samples); this.queuedAudioSamples += samples.length; this.playNext(generation);
        }
        catch { this.failVoice("Voice audio could not be played."); return; }
      }
    }
    if (content.turnComplete) {
      clearTimeout(this.flushTimer);
      this.flushTimer = setTimeout(() => {
        if (generation !== this.voiceGeneration) return;
        const user = this.inputTranscript.trim();
        const spoken = this.outputTranscript.trim();
        const fallback = this.outputFallback.trim();
        this.inputTranscript = ""; this.outputTranscript = ""; this.outputFallback = "";
        if (user) this.addMessage("user", user, "voice");
        const assistantText = spoken || fallback;
        if (assistantText) this.addMessage("model", assistantText, "voice");
        if (!this.currentPlayback && !this.audioQueue.length) this.setVoiceState("listening");
      }, 250);
    }
  }
  playNext(generation) {
    if (generation !== this.voiceGeneration || this.currentPlayback || !this.audioQueue.length || !this.playbackContext) return;
    const samples = this.audioQueue.shift();
    this.queuedAudioSamples = Math.max(0, this.queuedAudioSamples - samples.length);
    try {
      const buffer = this.playbackContext.createBuffer(1, samples.length, 24000);
      buffer.copyToChannel(samples, 0);
      const source = this.playbackContext.createBufferSource();
      this.currentPlayback = source;
      source.buffer = buffer;
      source.connect(this.playbackContext.destination);
      source.onended = () => {
        if (generation !== this.voiceGeneration || this.currentPlayback !== source) return;
        source.disconnect(); this.currentPlayback = null;
        if (this.audioQueue.length) this.playNext(generation);
        else if (voiceActiveStates.has(this.voiceState)) this.setVoiceState("listening");
      };
      source.start(); this.setVoiceState("speaking");
    } catch { this.failVoice("Voice audio could not be played."); }
  }
  failVoice(message) {
    if (this.closed || this.voiceState === "error") return;
    this.voiceError = message;
    this.cleanupVoice();
    this.setVoiceState("error");
  }
  cleanupVoice(closeSocket = true) {
    this.setupReady = false;
    clearTimeout(this.sessionTimer); this.sessionTimer = null;
    clearTimeout(this.flushTimer); this.flushTimer = null;
    this.processor && (this.processor.onaudioprocess = null);
    for (const node of [this.source, this.processor, this.silentGain]) { try { node?.disconnect(); } catch { /* already disconnected */ } }
    try { this.currentPlayback?.stop(); } catch { /* already ended */ }
    try { this.currentPlayback?.disconnect(); } catch { /* already disconnected */ }
    this.currentPlayback = null; this.audioQueue = []; this.queuedAudioSamples = 0;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source = null; this.processor = null; this.silentGain = null; this.stream = null;
    for (const context of [this.inputContext, this.playbackContext]) { try { context?.close(); } catch { /* already closed */ } }
    this.inputContext = null; this.playbackContext = null;
    if (this.socket && closeSocket) {
      this.socket.onopen = null; this.socket.onmessage = null; this.socket.onerror = null; this.socket.onclose = null;
      try { this.socket.close(1000, "Client stopped"); } catch { /* already closed */ }
    }
    this.socket = null; this.inputTranscript = ""; this.outputTranscript = ""; this.outputFallback = "";
  }
  stopVoice() {
    if (!voiceActiveStates.has(this.voiceState) && this.voiceState !== "error") return;
    ++this.voiceGeneration;
    this.cleanupVoice();
    this.voiceError = null;
    this.setVoiceState("idle");
  }
  clearHistory() {
    ++this.textGeneration;
    this.controller?.abort(); this.controller = null;
    this.textPending = false; this.textError = null; this.voiceError = null;
    ++this.voiceGeneration; this.cleanupVoice(); this.voiceState = "idle";
    this.messages = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* memory-only mode */ }
    this.emit();
  }
  close() {
    if (this.closed) return;
    ++this.textGeneration; this.controller?.abort(); this.controller = null; this.textPending = false;
    ++this.voiceGeneration; this.cleanupVoice(); this.voiceState = "idle";
    this.emit();
  }
  destroy() { this.close(); this.closed = true; this.listeners.clear(); }
}

export const audioCodec = { resample, encodePcm16, decodePcm16 };
