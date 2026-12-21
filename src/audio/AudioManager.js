import { MUSIC_TRACKS } from "./soundMap";

const STORAGE_KEYS = {
    music: "rps_music_volume",
    sfx: "rps_sfx_volume",
};

export class AudioManager {
    constructor() {
        this.ctx = null;
        this.sfxBuffers = {}; 
        this.music = null;
        this.currentMusicKey = null;
        this.musicVolume = this._readVolume(STORAGE_KEYS.music, 0.5);
        this.sfxVolume = this._readVolume(STORAGE_KEYS.sfx, 0.8);
    }

    _readVolume(key, fallback) {
        const v = parseFloat(localStorage.getItem(key));
        return Number.isFinite(v) ? v : fallback;
    }

    _writeVolume(key, value) {
        localStorage.setItem(key, String(value));
    }

    init() {
        if (this.ctx) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctx();
    }

    async loadSfx(folderGlob) {
        if (!this.ctx) this.init();
        const promises = Object.entries(folderGlob).map(async ([path, url]) => {
            const folder = path.split("/").at(-2); 
            if (!folder) return;
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            const buffer = await this.ctx.decodeAudioData(arrayBuffer);
            if (!this.sfxBuffers[folder]) this.sfxBuffers[folder] = [];
            this.sfxBuffers[folder].push(buffer);
        });
        await Promise.all(promises);
    }

    // случайный звук из папки 
    playSfx(folder) {
        if (!this.ctx) return;
        const buffers = this.sfxBuffers[folder];
        if (!buffers || buffers.length === 0) return;

        const buffer = buffers[Math.floor(Math.random() * buffers.length)];
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.value = this.sfxVolume;
        source.connect(gain).connect(this.ctx.destination);
        source.start(0);
    }

    playMusic(key, musicGlob) {
        const prefix = `/src/assets/music/${MUSIC_TRACKS[key]}/`;
        const urls = Object.keys(musicGlob)
            .filter((p) => p.startsWith(prefix))
            .map((p) => musicGlob[p]);
        if (urls.length === 0) return;

        if (this.currentMusicKey === key && this.music && !this.music.paused) {
            return;
        }

        this.currentMusicKey = key;

        const url = urls[Math.floor(Math.random() * urls.length)];

        if (this.music) {
            this.music.pause();
            this.music = null;
        }
        this.music = new Audio(url);
        this.music.loop = true;
        this.music.volume = this.musicVolume;
        const tryPlay = () => {
            this.music.play().catch(() => {
                this._pendingMusic = key;
            });
        };
        tryPlay();

        if (!this._musicUnlockHandler) {
            this._musicUnlockHandler = () => {
                if (this._pendingMusic && this.music) {
                    this.music.play().catch(() => {});
                    this._pendingMusic = null;
                }
            };
            document.addEventListener("click", this._musicUnlockHandler, {
                once: false,
            });
        }
    }

    setMusicVolume(v) {
        this.musicVolume = v;
        if (this.music) this.music.volume = v;
        this._writeVolume(STORAGE_KEYS.music, v);
    }

    setSfxVolume(v) {
        this.sfxVolume = v;
        this._writeVolume(STORAGE_KEYS.sfx, v);
    }

    getMusicVolume() {
        return this.musicVolume;
    }

    getSfxVolume() {
        return this.sfxVolume;
    }

    unlockMusic() {
        if (this._pendingMusic && this.music) {
            this.music.play().catch(() => {});
            this._pendingMusic = null;
        }
    }
}

export const audioManager = new AudioManager();
