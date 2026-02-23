/**
 * ICQ "Uh-Oh" sound — original MP3.
 */
import icqSoundFile from "@/assets/oh-oh-icq-sound.mp3";

let audio: HTMLAudioElement | null = null;

export function playIcqSound() {
  try {
    if (!audio) {
      audio = new Audio(icqSoundFile);
    }
    audio.currentTime = 0;
    audio.play().catch((e) => console.warn("Could not play ICQ sound:", e));
  } catch (e) {
    console.warn("Could not play ICQ sound:", e);
  }
}
