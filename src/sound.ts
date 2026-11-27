type Cue = 'jump' | 'pickup' | 'hit' | 'spring' | 'star' | 'parry' | 'rumble';
const notes: Record<Cue, [number, number, number]> = {
  jump: [270, 480, .09], pickup: [690, 960, .09], parry: [1720, 880, .105],
  hit: [180, 65, .18], spring: [160, 880, .22], star: [540, 1320, .3],
  rumble:[170,42,.72],
};
let context: AudioContext | undefined;
let enabled = false;
export async function toggleSound() {
  try {
    context ??= new AudioContext();
    if (!enabled) await context.resume();
    enabled = !enabled;
  } catch { enabled = false; }
  return enabled;
}
export function playCue(cue: Cue, pitch = 1) {
  if (!enabled || context?.state !== 'running') return;
  const [from,to,length] = notes[cue];
  const tone = context.createOscillator(), volume = context.createGain();
  const now = context.currentTime;
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(from*pitch,now);
  tone.frequency.exponentialRampToValueAtTime(to*pitch,now+length);
  volume.gain.setValueAtTime(.001,now);
  volume.gain.exponentialRampToValueAtTime(.09,now+.01);
  if(cue==='rumble')for(const beat of [.15,.31]){
    volume.gain.exponentialRampToValueAtTime(.012,now+beat);
    volume.gain.exponentialRampToValueAtTime(.13,now+beat+.025);
  }
  volume.gain.exponentialRampToValueAtTime(.001,now+length);
  tone.connect(volume).connect(context.destination);
  tone.start(now); tone.stop(now+length);
  tone.onended = () => { tone.disconnect(); volume.disconnect(); };
}
