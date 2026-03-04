const AudioManager = {
    ctx: null,

    init() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    },

    ensureContext() {
        if (!this.ctx) this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();
    },

    play(frequency, duration, type, volume) {
        if (!this.ctx) return;
        type = type || 'sine';
        volume = volume != null ? volume : 0.3;
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration / 1000);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration / 1000);
    },

    sweep(startFreq, endFreq, duration, type, volume) {
        if (!this.ctx) return;
        type = type || 'sine';
        volume = volume != null ? volume : 0.3;
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(endFreq, this.ctx.currentTime + duration / 1000);
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration / 1000);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration / 1000);
    },

    arpeggio(frequencies, noteDuration, volume) {
        noteDuration = noteDuration || 120;
        volume = volume || 0.25;
        var self = this;
        frequencies.forEach(function(freq, i) {
            setTimeout(function() { self.play(freq, noteDuration, 'sine', volume); }, i * noteDuration);
        });
    },

    playerHit()   { this.play(440, 50); },
    aiHit()       { this.play(350, 50); },
    wallBounce()  { this.play(220, 30, 'square', 0.15); },
    playerScore() { this.sweep(400, 800, 200); },
    aiScore()     { this.sweep(600, 200, 200); },
    win()         { this.arpeggio([523, 659, 784]); },
    lose()        { this.arpeggio([440, 349, 294], 150); },
    tick()        { this.play(800, 20, 'square', 0.15); },
    go()          { this.play(1000, 60); }
};
