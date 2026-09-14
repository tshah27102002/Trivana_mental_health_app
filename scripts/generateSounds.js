/**
 * Generate WAV sound effects for reward notifications.
 * 
 * Produces 5 short, soothing chime sounds using pure sine-wave math.
 * No external dependencies — just Node.js Buffer API.
 * 
 * Run: node scripts/generateSounds.js
 * Output: src/assets/sounds/*.wav
 */

const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 22050;
const BITS_PER_SAMPLE = 16;
const NUM_CHANNELS = 1;

// ─── Helpers ────────────────────────────────────────────────────────────────

function noteFreq(note) {
  // A4 = 440Hz, semitone formula
  const notes = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
                   C5: 523.25, D5: 587.33, E5: 659.26, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
                   C6: 1046.50, D6: 1174.66, E6: 1318.51 };
  return notes[note] || 440;
}

function generateTone(freq, duration, volume = 0.5, fadeIn = 0.01, fadeOut = 0.1) {
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(numSamples);
  
  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    const tNorm = i / numSamples;
    
    // Sine wave
    let sample = Math.sin(2 * Math.PI * freq * t);
    
    // Add subtle 2nd harmonic for warmth
    sample += 0.15 * Math.sin(2 * Math.PI * freq * 2 * t);
    
    // Envelope: fade in and fade out
    let envelope = 1.0;
    if (t < fadeIn) {
      envelope = t / fadeIn;
    } else if (t > duration - fadeOut) {
      envelope = (duration - t) / fadeOut;
    }
    
    // Exponential decay for natural sound
    envelope *= Math.exp(-t * 2.5);
    
    samples[i] = sample * volume * envelope;
  }
  
  return samples;
}

function mixSamples(...arrays) {
  const maxLen = Math.max(...arrays.map(a => a.length));
  const result = new Float32Array(maxLen);
  
  for (const arr of arrays) {
    for (let i = 0; i < arr.length; i++) {
      result[i] += arr[i];
    }
  }
  
  // Normalize to prevent clipping
  let maxVal = 0;
  for (let i = 0; i < result.length; i++) {
    maxVal = Math.max(maxVal, Math.abs(result[i]));
  }
  if (maxVal > 0.95) {
    const norm = 0.95 / maxVal;
    for (let i = 0; i < result.length; i++) {
      result[i] *= norm;
    }
  }
  
  return result;
}

function offsetSamples(samples, offsetSeconds) {
  const offsetN = Math.floor(SAMPLE_RATE * offsetSeconds);
  const result = new Float32Array(samples.length + offsetN);
  for (let i = 0; i < samples.length; i++) {
    result[i + offsetN] = samples[i];
  }
  return result;
}

function samplesToWav(samples) {
  const dataLength = samples.length * 2; // 16-bit = 2 bytes per sample
  const buffer = Buffer.alloc(44 + dataLength);
  
  // WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // fmt chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(NUM_CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * NUM_CHANNELS * BITS_PER_SAMPLE / 8, 28); // byte rate
  buffer.writeUInt16LE(NUM_CHANNELS * BITS_PER_SAMPLE / 8, 32); // block align
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataLength, 40);
  
  // Write samples
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const intVal = Math.floor(clamped * 32767);
    buffer.writeInt16LE(intVal, 44 + i * 2);
  }
  
  return buffer;
}

function saveWav(filename, samples) {
  const wavBuffer = samplesToWav(samples);
  const outDir = path.join(__dirname, '..', 'src', 'assets', 'sounds');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const filePath = path.join(outDir, filename);
  fs.writeFileSync(filePath, wavBuffer);
  console.log(`✅ Generated ${filename} (${(wavBuffer.length / 1024).toFixed(1)} KB)`);
}

// ─── Sound Definitions ─────────────────────────────────────────────────────

function generateRewardChime() {
  // Ascending 3-note chime: C5 → E5 → G5 (major chord arpeggio)  
  const n1 = generateTone(noteFreq('C5'), 0.25, 0.6, 0.005, 0.08);
  const n2 = offsetSamples(generateTone(noteFreq('E5'), 0.25, 0.6, 0.005, 0.08), 0.15);
  const n3 = offsetSamples(generateTone(noteFreq('G5'), 0.35, 0.5, 0.005, 0.15), 0.30);
  return mixSamples(n1, n2, n3);
}

function generateAchievement() {
  // Triumphant fanfare: C5 → E5 → G5 → C6 (full octave climb)
  const n1 = generateTone(noteFreq('C5'), 0.2, 0.55, 0.005, 0.06);
  const n2 = offsetSamples(generateTone(noteFreq('E5'), 0.2, 0.55, 0.005, 0.06), 0.12);
  const n3 = offsetSamples(generateTone(noteFreq('G5'), 0.25, 0.55, 0.005, 0.08), 0.24);
  const n4 = offsetSamples(generateTone(noteFreq('C6'), 0.45, 0.5, 0.005, 0.25), 0.40);
  return mixSamples(n1, n2, n3, n4);
}

function generateLevelUp() {
  // Rising sweep with shimmer: E5 → G5 → B5 → E6 + shimmer
  const n1 = generateTone(noteFreq('E5'), 0.18, 0.5, 0.005, 0.05);
  const n2 = offsetSamples(generateTone(noteFreq('G5'), 0.18, 0.5, 0.005, 0.05), 0.10);
  const n3 = offsetSamples(generateTone(noteFreq('B5'), 0.22, 0.5, 0.005, 0.08), 0.20);
  const n4 = offsetSamples(generateTone(noteFreq('E6'), 0.5, 0.45, 0.005, 0.3), 0.32);
  // Shimmer: high harmonic
  const shimmer = offsetSamples(generateTone(noteFreq('E6') * 2, 0.3, 0.12, 0.01, 0.2), 0.35);
  return mixSamples(n1, n2, n3, n4, shimmer);
}

function generateStreak() {
  // Quick double-ping: G5 → C6
  const n1 = generateTone(noteFreq('G5'), 0.18, 0.55, 0.003, 0.08);
  const n2 = offsetSamples(generateTone(noteFreq('C6'), 0.25, 0.5, 0.003, 0.12), 0.12);
  return mixSamples(n1, n2);
}

function generateComplete() {
  // Soft single ding with warmth: E5 with harmonics
  const base = generateTone(noteFreq('E5'), 0.35, 0.5, 0.003, 0.18);
  const harmonic = generateTone(noteFreq('E6'), 0.25, 0.12, 0.003, 0.15);
  return mixSamples(base, harmonic);
}

// ─── Main ───────────────────────────────────────────────────────────────────

console.log('🎵 Generating reward sound effects...\n');

saveWav('reward_chime.wav', generateRewardChime());
saveWav('achievement.wav', generateAchievement());
saveWav('levelup.wav', generateLevelUp());
saveWav('streak.wav', generateStreak());
saveWav('complete.wav', generateComplete());

console.log('\n✅ All sounds generated successfully!');
console.log('📁 Location: src/assets/sounds/');
